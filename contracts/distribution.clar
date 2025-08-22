;; Distribution and Community Contract
;; Manages platform distribution, marketing coordination, and community engagement

;; Constants
(define-constant CONTRACT-OWNER tx-sender)
(define-constant ERR-NOT-AUTHORIZED (err u400))
(define-constant ERR-ALREADY-EXISTS (err u401))
(define-constant ERR-NOT-FOUND (err u402))
(define-constant ERR-INVALID-INPUT (err u403))
(define-constant ERR-CAMPAIGN-ACTIVE (err u404))
(define-constant ERR-PLATFORM-UNAVAILABLE (err u405))
(define-constant ERR-INSUFFICIENT-RATING (err u406))
(define-constant ERR-CONTENT-FLAGGED (err u407))

;; Data Variables
(define-data-var next-distribution-id uint u1)
(define-data-var next-campaign-id uint u1)
(define-data-var next-feedback-id uint u1)
(define-data-var next-content-id uint u1)

;; Data Maps
(define-map distribution-plans
  { distribution-id: uint }
  {
    project-id: uint,
    creator: principal,
    title: (string-ascii 100),
    description: (string-ascii 500),
    target-platforms: (list 10 (string-ascii 50)),
    launch-date: uint,
    coordination-status: (string-ascii 50),
    total-platforms: uint,
    active-platforms: uint,
    creation-date: uint,
    is-active: bool
  }
)

(define-map platform-configurations
  { distribution-id: uint, platform: (string-ascii 50) }
  {
    platform-requirements: (string-ascii 1000),
    submission-date: (optional uint),
    approval-date: (optional uint),
    launch-date: (optional uint),
    status: (string-ascii 50),
    platform-contact: (optional principal),
    revenue-share: uint,
    minimum-rating: uint,
    content-guidelines: (string-ascii 500),
    is-live: bool
  }
)

(define-map marketing-campaigns
  { campaign-id: uint }
  {
    distribution-id: uint,
    campaign-type: (string-ascii 50),
    title: (string-ascii 100),
    description: (string-ascii 500),
    target-audience: (string-ascii 200),
    budget: uint,
    start-date: uint,
    end-date: uint,
    platforms: (list 5 (string-ascii 50)),
    metrics-target: (string-ascii 200),
    current-reach: uint,
    engagement-rate: uint,
    conversion-rate: uint,
    status: (string-ascii 50),
    is-active: bool
  }
)

(define-map platform-metrics
  { distribution-id: uint, platform: (string-ascii 50), period: (string-ascii 50) }
  {
    downloads: uint,
    active-users: uint,
    revenue: uint,
    rating: uint,
    review-count: uint,
    retention-rate: uint,
    conversion-rate: uint,
    period-start: uint,
    period-end: uint,
    growth-rate: int
  }
)

(define-map player-feedback
  { feedback-id: uint }
  {
    project-id: uint,
    player: principal,
    feedback-type: (string-ascii 50),
    category: (string-ascii 100),
    title: (string-ascii 100),
    content: (string-ascii 1000),
    rating: uint,
    platform: (string-ascii 50),
    submission-date: uint,
    status: (string-ascii 50),
    developer-response: (optional (string-ascii 500)),
    response-date: (optional uint),
    is-verified: bool,
    helpfulness-score: uint
  }
)

(define-map community-metrics
  { project-id: uint, period: (string-ascii 50) }
  {
    total-feedback: uint,
    average-rating: uint,
    response-rate: uint,
    engagement-score: uint,
    community-size: uint,
    active-contributors: uint,
    content-submissions: uint,
    period-start: uint,
    period-end: uint,
    sentiment-score: int
  }
)

(define-map user-generated-content
  { content-id: uint }
  {
    project-id: uint,
    creator: principal,
    content-type: (string-ascii 50),
    title: (string-ascii 100),
    description: (string-ascii 500),
    content-hash: (buff 32),
    submission-date: uint,
    approval-status: (string-ascii 50),
    moderator: (optional principal),
    moderation-date: (optional uint),
    community-rating: uint,
    download-count: uint,
    attribution-required: bool,
    license-type: (string-ascii 50),
    is-featured: bool
  }
)

(define-map developer-communications
  { project-id: uint, communication-id: uint }
  {
    developer: principal,
    communication-type: (string-ascii 50),
    title: (string-ascii 100),
    message: (string-ascii 1000),
    target-audience: (string-ascii 100),
    publication-date: uint,
    engagement-count: uint,
    response-count: uint,
    is-pinned: bool,
    is-active: bool
  }
)

;; Private Functions
(define-private (is-valid-string (str (string-ascii 100)))
  (> (len str) u0)
)

(define-private (is-future-date (date uint))
  (> date block-height)
)

(define-private (calculate-engagement-score (feedback-count uint) (community-size uint))
  (if (> community-size u0)
    (/ (* feedback-count u100) community-size)
    u0
  )
)

(define-private (is-platform-ready (distribution-id uint) (platform (string-ascii 50)))
  (match (map-get? platform-configurations { distribution-id: distribution-id, platform: platform })
    config-data
    (and
      (is-eq (get status config-data) "approved")
      (is-some (get approval-date config-data))
    )
    false
  )
)

(define-private (update-community-metrics (project-id uint))
  (let
    (
      (current-period "monthly")
      (existing-metrics (map-get? community-metrics { project-id: project-id, period: current-period }))
    )
    (match existing-metrics
      metrics-data
      (map-set community-metrics
        { project-id: project-id, period: current-period }
        (merge metrics-data {
          total-feedback: (+ (get total-feedback metrics-data) u1),
          engagement-score: (calculate-engagement-score
            (+ (get total-feedback metrics-data) u1)
            (get community-size metrics-data)
          )
        })
      )
      (map-set community-metrics
        { project-id: project-id, period: current-period }
        {
          total-feedback: u1,
          average-rating: u0,
          response-rate: u0,
          engagement-score: u0,
          community-size: u1,
          active-contributors: u1,
          content-submissions: u0,
          period-start: block-height,
          period-end: (+ block-height u4320), ;; ~30 days
          sentiment-score: 0
        }
      )
    )
  )
)

;; Public Functions

;; Create distribution plan
(define-public (create-distribution-plan
  (project-id uint)
  (title (string-ascii 100))
  (description (string-ascii 500))
  (target-platforms (list 10 (string-ascii 50)))
  (launch-date uint)
)
  (let
    (
      (distribution-id (var-get next-distribution-id))
      (platform-count (len target-platforms))
    )
    (asserts! (is-valid-string title) ERR-INVALID-INPUT)
    (asserts! (> (len description) u0) ERR-INVALID-INPUT)
    (asserts! (> platform-count u0) ERR-INVALID-INPUT)
    (asserts! (is-future-date launch-date) ERR-INVALID-INPUT)

    (map-set distribution-plans
      { distribution-id: distribution-id }
      {
        project-id: project-id,
        creator: tx-sender,
        title: title,
        description: description,
        target-platforms: target-platforms,
        launch-date: launch-date,
        coordination-status: "planning",
        total-platforms: platform-count,
        active-platforms: u0,
        creation-date: block-height,
        is-active: true
      }
    )

    (var-set next-distribution-id (+ distribution-id u1))
    (print { event: "distribution-plan-created", distribution-id: distribution-id, creator: tx-sender, platforms: platform-count })
    (ok distribution-id)
  )
)

;; Configure platform requirements
(define-public (configure-platform
  (distribution-id uint)
  (platform (string-ascii 50))
  (platform-requirements (string-ascii 1000))
  (revenue-share uint)
  (minimum-rating uint)
  (content-guidelines (string-ascii 500))
)
  (let
    (
      (distribution-data (unwrap! (map-get? distribution-plans { distribution-id: distribution-id }) ERR-NOT-FOUND))
    )
    (asserts! (is-eq (get creator distribution-data) tx-sender) ERR-NOT-AUTHORIZED)
    (asserts! (get is-active distribution-data) ERR-NOT-FOUND)
    (asserts! (is-some (index-of (get target-platforms distribution-data) platform)) ERR-INVALID-INPUT)
    (asserts! (<= revenue-share u10000) ERR-INVALID-INPUT) ;; Max 100%
    (asserts! (<= minimum-rating u10) ERR-INVALID-INPUT)

    (map-set platform-configurations
      { distribution-id: distribution-id, platform: platform }
      {
        platform-requirements: platform-requirements,
        submission-date: none,
        approval-date: none,
        launch-date: none,
        status: "configured",
        platform-contact: none,
        revenue-share: revenue-share,
        minimum-rating: minimum-rating,
        content-guidelines: content-guidelines,
        is-live: false
      }
    )

    (print { event: "platform-configured", distribution-id: distribution-id, platform: platform, revenue-share: revenue-share })
    (ok true)
  )
)

;; Submit to platform
(define-public (submit-to-platform (distribution-id uint) (platform (string-ascii 50)))
  (let
    (
      (distribution-data (unwrap! (map-get? distribution-plans { distribution-id: distribution-id }) ERR-NOT-FOUND))
      (platform-data (unwrap! (map-get? platform-configurations { distribution-id: distribution-id, platform: platform }) ERR-NOT-FOUND))
    )
    (asserts! (is-eq (get creator distribution-data) tx-sender) ERR-NOT-AUTHORIZED)
    (asserts! (is-eq (get status platform-data) "configured") ERR-INVALID-INPUT)

    (map-set platform-configurations
      { distribution-id: distribution-id, platform: platform }
      (merge platform-data {
        submission-date: (some block-height),
        status: "submitted"
      })
    )

    (print { event: "platform-submission", distribution-id: distribution-id, platform: platform, submission-date: block-height })
    (ok true)
  )
)

;; Approve platform submission (platform representative)
(define-public (approve-platform-submission
  (distribution-id uint)
  (platform (string-ascii 50))
  (platform-contact principal)
)
  (let
    (
      (platform-data (unwrap! (map-get? platform-configurations { distribution-id: distribution-id, platform: platform }) ERR-NOT-FOUND))
    )
    (asserts! (is-eq (get status platform-data) "submitted") ERR-INVALID-INPUT)

    (map-set platform-configurations
      { distribution-id: distribution-id, platform: platform }
      (merge platform-data {
        approval-date: (some block-height),
        status: "approved",
        platform-contact: (some platform-contact)
      })
    )

    (print { event: "platform-approved", distribution-id: distribution-id, platform: platform, contact: platform-contact })
    (ok true)
  )
)

;; Launch on platform
(define-public (launch-on-platform (distribution-id uint) (platform (string-ascii 50)))
  (let
    (
      (distribution-data (unwrap! (map-get? distribution-plans { distribution-id: distribution-id }) ERR-NOT-FOUND))
      (platform-data (unwrap! (map-get? platform-configurations { distribution-id: distribution-id, platform: platform }) ERR-NOT-FOUND))
    )
    (asserts! (is-eq (get creator distribution-data) tx-sender) ERR-NOT-AUTHORIZED)
    (asserts! (is-platform-ready distribution-id platform) ERR-PLATFORM-UNAVAILABLE)
    (asserts! (>= block-height (get launch-date distribution-data)) ERR-INVALID-INPUT)

    (map-set platform-configurations
      { distribution-id: distribution-id, platform: platform }
      (merge platform-data {
        launch-date: (some block-height),
        status: "live",
        is-live: true
      })
    )

    ;; Update distribution plan
    (map-set distribution-plans
      { distribution-id: distribution-id }
      (merge distribution-data {
        active-platforms: (+ (get active-platforms distribution-data) u1),
        coordination-status: "active"
      })
    )

    (print { event: "platform-launched", distribution-id: distribution-id, platform: platform, launch-date: block-height })
    (ok true)
  )
)

;; Create marketing campaign
(define-public (create-marketing-campaign
  (distribution-id uint)
  (campaign-type (string-ascii 50))
  (title (string-ascii 100))
  (description (string-ascii 500))
  (target-audience (string-ascii 200))
  (budget uint)
  (start-date uint)
  (end-date uint)
  (platforms (list 5 (string-ascii 50)))
  (metrics-target (string-ascii 200))
)
  (let
    (
      (campaign-id (var-get next-campaign-id))
      (distribution-data (unwrap! (map-get? distribution-plans { distribution-id: distribution-id }) ERR-NOT-FOUND))
    )
    (asserts! (is-eq (get creator distribution-data) tx-sender) ERR-NOT-AUTHORIZED)
    (asserts! (is-valid-string title) ERR-INVALID-INPUT)
    (asserts! (> budget u0) ERR-INVALID-INPUT)
    (asserts! (is-future-date start-date) ERR-INVALID-INPUT)
    (asserts! (> end-date start-date) ERR-INVALID-INPUT)
    (asserts! (> (len platforms) u0) ERR-INVALID-INPUT)

    (map-set marketing-campaigns
      { campaign-id: campaign-id }
      {
        distribution-id: distribution-id,
        campaign-type: campaign-type,
        title: title,
        description: description,
        target-audience: target-audience,
        budget: budget,
        start-date: start-date,
        end-date: end-date,
        platforms: platforms,
        metrics-target: metrics-target,
        current-reach: u0,
        engagement-rate: u0,
        conversion-rate: u0,
        status: "planned",
        is-active: false
      }
    )

    (var-set next-campaign-id (+ campaign-id u1))
    (print { event: "campaign-created", campaign-id: campaign-id, distribution-id: distribution-id, budget: budget })
    (ok campaign-id)
  )
)

;; Submit player feedback
(define-public (submit-feedback
  (project-id uint)
  (feedback-type (string-ascii 50))
  (category (string-ascii 100))
  (title (string-ascii 100))
  (content (string-ascii 1000))
  (rating uint)
  (platform (string-ascii 50))
)
  (let
    (
      (feedback-id (var-get next-feedback-id))
    )
    (asserts! (is-valid-string title) ERR-INVALID-INPUT)
    (asserts! (> (len content) u0) ERR-INVALID-INPUT)
    (asserts! (> rating u0) ERR-INVALID-INPUT)
    (asserts! (<= rating u10) ERR-INVALID-INPUT)

    (map-set player-feedback
      { feedback-id: feedback-id }
      {
        project-id: project-id,
        player: tx-sender,
        feedback-type: feedback-type,
        category: category,
        title: title,
        content: content,
        rating: rating,
        platform: platform,
        submission-date: block-height,
        status: "submitted",
        developer-response: none,
        response-date: none,
        is-verified: false,
        helpfulness-score: u0
      }
    )

    ;; Update community metrics
    (update-community-metrics project-id)

    (var-set next-feedback-id (+ feedback-id u1))
    (print { event: "feedback-submitted", feedback-id: feedback-id, project-id: project-id, rating: rating })
    (ok feedback-id)
  )
)

;; Respond to player feedback
(define-public (respond-to-feedback
  (feedback-id uint)
  (response (string-ascii 500))
)
  (let
    (
      (feedback-data (unwrap! (map-get? player-feedback { feedback-id: feedback-id }) ERR-NOT-FOUND))
    )
    (asserts! (> (len response) u0) ERR-INVALID-INPUT)
    (asserts! (is-eq (get status feedback-data) "submitted") ERR-INVALID-INPUT)

    (map-set player-feedback
      { feedback-id: feedback-id }
      (merge feedback-data {
        developer-response: (some response),
        response-date: (some block-height),
        status: "responded"
      })
    )

    (print { event: "feedback-responded", feedback-id: feedback-id, developer: tx-sender })
    (ok true)
  )
)

;; Submit user-generated content
(define-public (submit-user-content
  (project-id uint)
  (content-type (string-ascii 50))
  (title (string-ascii 100))
  (description (string-ascii 500))
  (content-hash (buff 32))
  (attribution-required bool)
  (license-type (string-ascii 50))
)
  (let
    (
      (content-id (var-get next-content-id))
    )
    (asserts! (is-valid-string title) ERR-INVALID-INPUT)
    (asserts! (> (len description) u0) ERR-INVALID-INPUT)
    (asserts! (> (len content-hash) u0) ERR-INVALID-INPUT)

    (map-set user-generated-content
      { content-id: content-id }
      {
        project-id: project-id,
        creator: tx-sender,
        content-type: content-type,
        title: title,
        description: description,
        content-hash: content-hash,
        submission-date: block-height,
        approval-status: "pending",
        moderator: none,
        moderation-date: none,
        community-rating: u0,
        download-count: u0,
        attribution-required: attribution-required,
        license-type: license-type,
        is-featured: false
      }
    )

    (var-set next-content-id (+ content-id u1))
    (print { event: "user-content-submitted", content-id: content-id, project-id: project-id, creator: tx-sender })
    (ok content-id)
  )
)

;; Moderate user-generated content
(define-public (moderate-user-content
  (content-id uint)
  (approval-status (string-ascii 50))
)
  (let
    (
      (content-data (unwrap! (map-get? user-generated-content { content-id: content-id }) ERR-NOT-FOUND))
    )
    (asserts! (is-eq (get approval-status content-data) "pending") ERR-INVALID-INPUT)

    (map-set user-generated-content
      { content-id: content-id }
      (merge content-data {
        approval-status: approval-status,
        moderator: (some tx-sender),
        moderation-date: (some block-height)
      })
    )

    (print { event: "content-moderated", content-id: content-id, status: approval-status, moderator: tx-sender })
    (ok true)
  )
)

;; Update platform metrics
(define-public (update-platform-metrics
  (distribution-id uint)
  (platform (string-ascii 50))
  (period (string-ascii 50))
  (downloads uint)
  (active-users uint)
  (revenue uint)
  (rating uint)
  (review-count uint)
)
  (let
    (
      (distribution-data (unwrap! (map-get? distribution-plans { distribution-id: distribution-id }) ERR-NOT-FOUND))
    )
    (asserts! (is-eq (get creator distribution-data) tx-sender) ERR-NOT-AUTHORIZED)
    (asserts! (<= rating u10) ERR-INVALID-INPUT)

    (map-set platform-metrics
      { distribution-id: distribution-id, platform: platform, period: period }
      {
        downloads: downloads,
        active-users: active-users,
        revenue: revenue,
        rating: rating,
        review-count: review-count,
        retention-rate: u0,
        conversion-rate: u0,
        period-start: block-height,
        period-end: (+ block-height u4320), ;; ~30 days
        growth-rate: 0
      }
    )

    (print { event: "metrics-updated", distribution-id: distribution-id, platform: platform, downloads: downloads })
    (ok true)
  )
)

;; Read-only functions

(define-read-only (get-distribution-plan (distribution-id uint))
  (map-get? distribution-plans { distribution-id: distribution-id })
)

(define-read-only (get-platform-config (distribution-id uint) (platform (string-ascii 50)))
  (map-get? platform-configurations { distribution-id: distribution-id, platform: platform })
)

(define-read-only (get-marketing-campaign (campaign-id uint))
  (map-get? marketing-campaigns { campaign-id: campaign-id })
)

(define-read-only (get-platform-metrics (distribution-id uint) (platform (string-ascii 50)) (period (string-ascii 50)))
  (map-get? platform-metrics { distribution-id: distribution-id, platform: platform, period: period })
)

(define-read-only (get-player-feedback (feedback-id uint))
  (map-get? player-feedback { feedback-id: feedback-id })
)

(define-read-only (get-community-metrics (project-id uint) (period (string-ascii 50)))
  (map-get? community-metrics { project-id: project-id, period: period })
)

(define-read-only (get-user-content (content-id uint))
  (map-get? user-generated-content { content-id: content-id })
)

(define-read-only (is-platform-live (distribution-id uint) (platform (string-ascii 50)))
  (match (map-get? platform-configurations { distribution-id: distribution-id, platform: platform })
    config-data (get is-live config-data)
    false
  )
)

(define-read-only (get-distribution-progress (distribution-id uint))
  (match (map-get? distribution-plans { distribution-id: distribution-id })
    plan-data
    (if (> (get total-platforms plan-data) u0)
      (/ (* (get active-platforms plan-data) u100) (get total-platforms plan-data))
      u0
    )
    u0
  )
)

(define-read-only (get-next-distribution-id)
  (var-get next-distribution-id)
)

(define-read-only (get-next-campaign-id)
  (var-get next-campaign-id)
)

(define-read-only (get-next-feedback-id)
  (var-get next-feedback-id)
)

(define-read-only (get-next-content-id)
  (var-get next-content-id)
)
