import { describe, it, expect, beforeEach } from "vitest"

describe("Distribution and Community Contract Tests", () => {
  let contractState
  let mockTxSender
  let mockBlockHeight
  
  beforeEach(() => {
    contractState = {
      nextDistributionId: 1,
      nextCampaignId: 1,
      nextFeedbackId: 1,
      nextContentId: 1,
      distributionPlans: new Map(),
      platformConfigurations: new Map(),
      marketingCampaigns: new Map(),
      platformMetrics: new Map(),
      playerFeedback: new Map(),
      communityMetrics: new Map(),
      userGeneratedContent: new Map(),
      developerCommunications: new Map(),
    }
    mockTxSender = "ST1PQHQKV0RJXZFY1DGX8MNSNYVE3VGZJSRTPGZGM"
    mockBlockHeight = 1000
  })
  
  describe("Distribution Plan Management", () => {
    it("should create distribution plan successfully", () => {
      const platforms = ["Steam", "Epic Games", "PlayStation", "Xbox"]
      const result = createDistributionPlan(
          1,
          "Multi-Platform Launch",
          "Launch across major gaming platforms",
          platforms,
          mockBlockHeight + 1000,
      )
      
      expect(result.success).toBe(true)
      expect(result.value).toBe(1)
      
      const planData = contractState.distributionPlans.get(1)
      expect(planData.creator).toBe(mockTxSender)
      expect(planData.title).toBe("Multi-Platform Launch")
      expect(planData.targetPlatforms).toEqual(platforms)
      expect(planData.totalPlatforms).toBe(4)
      expect(planData.activePlatforms).toBe(0)
      expect(planData.coordinationStatus).toBe("planning")
    })
    
    it("should fail with empty platform list", () => {
      const result = createDistributionPlan(1, "Empty Launch", "Description", [], mockBlockHeight + 1000)
      
      expect(result.success).toBe(false)
      expect(result.error).toBe(403) // ERR-INVALID-INPUT
    })
    
    it("should fail with past launch date", () => {
      const platforms = ["Steam"]
      const result = createDistributionPlan(1, "Past Launch", "Description", platforms, mockBlockHeight - 100)
      
      expect(result.success).toBe(false)
      expect(result.error).toBe(403) // ERR-INVALID-INPUT
    })
  })
  
  describe("Platform Configuration", () => {
    beforeEach(() => {
      const platforms = ["Steam", "Epic Games"]
      createDistributionPlan(1, "Test Launch", "Description", platforms, mockBlockHeight + 1000)
    })
    
    it("should configure platform successfully", () => {
      const result = configurePlatform(
          1,
          "Steam",
          "Steam platform requirements and guidelines",
          3000,
          7,
          "Steam content policy",
      )
      
      expect(result.success).toBe(true)
      
      const configKey = `${1}-Steam`
      expect(contractState.platformConfigurations.has(configKey)).toBe(true)
      
      const configData = contractState.platformConfigurations.get(configKey)
      expect(configData.revenueShare).toBe(3000) // 30%
      expect(configData.minimumRating).toBe(7)
      expect(configData.status).toBe("configured")
      expect(configData.isLive).toBe(false)
    })
    
    it("should fail for non-target platform", () => {
      const result = configurePlatform(1, "PlayStation", "PS requirements", 3000, 7, "PS policy")
      
      expect(result.success).toBe(false)
      expect(result.error).toBe(403) // ERR-INVALID-INPUT
    })
    
    it("should validate revenue share limits", () => {
      const result = configurePlatform(1, "Steam", "Requirements", 15000, 7, "Policy") // 150%
      
      expect(result.success).toBe(false)
      expect(result.error).toBe(403) // ERR-INVALID-INPUT
    })
  })
  
  describe("Platform Submission and Approval Workflow", () => {
    beforeEach(() => {
      const platforms = ["Steam"]
      createDistributionPlan(1, "Test Launch", "Description", platforms, mockBlockHeight + 1000)
      configurePlatform(1, "Steam", "Requirements", 3000, 7, "Policy")
    })
    
    it("should submit to platform successfully", () => {
      const result = submitToPlatform(1, "Steam")
      
      expect(result.success).toBe(true)
      
      const configKey = `${1}-Steam`
      const configData = contractState.platformConfigurations.get(configKey)
      expect(configData.status).toBe("submitted")
      expect(configData.submissionDate).toBe(mockBlockHeight)
    })
    
    it("should approve platform submission", () => {
      submitToPlatform(1, "Steam")
      
      const platformContact = "ST2CY5V39NHDPWSXMW9QDT3HC3GD6Q6XX4CFRK9AG"
      const result = approvePlatformSubmission(1, "Steam", platformContact)
      
      expect(result.success).toBe(true)
      
      const configKey = `${1}-Steam`
      const configData = contractState.platformConfigurations.get(configKey)
      expect(configData.status).toBe("approved")
      expect(configData.approvalDate).toBe(mockBlockHeight)
      expect(configData.platformContact).toBe(platformContact)
    })
    
    it("should launch on platform successfully", () => {
      submitToPlatform(1, "Steam")
      approvePlatformSubmission(1, "Steam", "ST2CY5V39NHDPWSXMW9QDT3HC3GD6Q6XX4CFRK9AG")
      
      // Fast forward to launch date
      mockBlockHeight += 1000
      
      const result = launchOnPlatform(1, "Steam")
      
      expect(result.success).toBe(true)
      
      const configKey = `${1}-Steam`
      const configData = contractState.platformConfigurations.get(configKey)
      expect(configData.status).toBe("live")
      expect(configData.isLive).toBe(true)
      expect(configData.launchDate).toBe(mockBlockHeight)
      
      const planData = contractState.distributionPlans.get(1)
      expect(planData.activePlatforms).toBe(1)
      expect(planData.coordinationStatus).toBe("active")
    })
    
    it("should fail launch before approval", () => {
      submitToPlatform(1, "Steam")
      
      mockBlockHeight += 1000
      const result = launchOnPlatform(1, "Steam")
      
      expect(result.success).toBe(false)
      expect(result.error).toBe(405) // ERR-PLATFORM-UNAVAILABLE
    })
  })
  
  describe("Marketing Campaign Management", () => {
    beforeEach(() => {
      const platforms = ["Steam"]
      createDistributionPlan(1, "Test Launch", "Description", platforms, mockBlockHeight + 1000)
    })
    
    it("should create marketing campaign successfully", () => {
      const campaignPlatforms = ["Twitter", "YouTube", "Twitch"]
      const result = createMarketingCampaign(
          1,
          "pre-launch",
          "Pre-Launch Hype Campaign",
          "Build excitement before launch",
          "Gamers 18-35",
          50000,
          mockBlockHeight + 100,
          mockBlockHeight + 800,
          campaignPlatforms,
          "100K impressions, 5K clicks",
      )
      
      expect(result.success).toBe(true)
      expect(result.value).toBe(1)
      
      const campaignData = contractState.marketingCampaigns.get(1)
      expect(campaignData.distributionId).toBe(1)
      expect(campaignData.title).toBe("Pre-Launch Hype Campaign")
      expect(campaignData.budget).toBe(50000)
      expect(campaignData.platforms).toEqual(campaignPlatforms)
      expect(campaignData.status).toBe("planned")
    })
    
    it("should validate campaign dates", () => {
      const result = createMarketingCampaign(
          1,
          "invalid",
          "Invalid Campaign",
          "Description",
          "Audience",
          10000,
          mockBlockHeight + 500,
          mockBlockHeight + 200,
          ["Twitter"],
          "Metrics",
      )
      
      expect(result.success).toBe(false)
      expect(result.error).toBe(403) // ERR-INVALID-INPUT (end before start)
    })
  })
  
  describe("Player Feedback System", () => {
    it("should submit player feedback successfully", () => {
      const result = submitFeedback(
          1,
          "bug-report",
          "gameplay",
          "Game Crash Issue",
          "Game crashes when entering level 3",
          3,
          "Steam",
      )
      
      expect(result.success).toBe(true)
      expect(result.value).toBe(1)
      
      const feedbackData = contractState.playerFeedback.get(1)
      expect(feedbackData.projectId).toBe(1)
      expect(feedbackData.player).toBe(mockTxSender)
      expect(feedbackData.title).toBe("Game Crash Issue")
      expect(feedbackData.rating).toBe(3)
      expect(feedbackData.status).toBe("submitted")
      expect(feedbackData.isVerified).toBe(false)
    })
    
    it("should validate rating range", () => {
      const result = submitFeedback(1, "review", "general", "Great Game", "Love it!", 15, "Steam")
      
      expect(result.success).toBe(false)
      expect(result.error).toBe(403) // ERR-INVALID-INPUT
    })
    
    it("should respond to feedback successfully", () => {
      submitFeedback(1, "bug-report", "gameplay", "Bug Report", "Found a bug", 5, "Steam")
      
      const result = respondToFeedback(1, "Thank you for the report! We will fix this in the next update.")
      
      expect(result.success).toBe(true)
      
      const feedbackData = contractState.playerFeedback.get(1)
      expect(feedbackData.developerResponse).toBe("Thank you for the report! We will fix this in the next update.")
      expect(feedbackData.responseDate).toBe(mockBlockHeight)
      expect(feedbackData.status).toBe("responded")
    })
    
    it("should update community metrics when feedback submitted", () => {
      submitFeedback(1, "review", "general", "Good Game", "Enjoying it", 8, "Steam")
      
      const metricsKey = `${1}-monthly`
      expect(contractState.communityMetrics.has(metricsKey)).toBe(true)
      
      const metricsData = contractState.communityMetrics.get(metricsKey)
      expect(metricsData.totalFeedback).toBe(1)
      expect(metricsData.communitySize).toBe(1)
    })
  })
  
  describe("User-Generated Content Management", () => {
    it("should submit user content successfully", () => {
      const contentHash = new Uint8Array([
        1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23, 24, 25, 26, 27, 28, 29, 30,
        31, 32,
      ])
      const result = submitUserContent(
          1,
          "mod",
          "Awesome Mod",
          "A cool gameplay modification",
          contentHash,
          true,
          "CC-BY-SA",
      )
      
      expect(result.success).toBe(true)
      expect(result.value).toBe(1)
      
      const contentData = contractState.userGeneratedContent.get(1)
      expect(contentData.projectId).toBe(1)
      expect(contentData.creator).toBe(mockTxSender)
      expect(contentData.title).toBe("Awesome Mod")
      expect(contentData.approvalStatus).toBe("pending")
      expect(contentData.attributionRequired).toBe(true)
      expect(contentData.licenseType).toBe("CC-BY-SA")
    })
    
    it("should moderate user content successfully", () => {
      const contentHash = new Uint8Array(32).fill(1)
      submitUserContent(1, "mod", "Test Mod", "Description", contentHash, false, "MIT")
      
      const result = moderateUserContent(1, "approved")
      
      expect(result.success).toBe(true)
      
      const contentData = contractState.userGeneratedContent.get(1)
      expect(contentData.approvalStatus).toBe("approved")
      expect(contentData.moderator).toBe(mockTxSender)
      expect(contentData.moderationDate).toBe(mockBlockHeight)
    })
    
    it("should fail to moderate already processed content", () => {
      const contentHash = new Uint8Array(32).fill(1)
      submitUserContent(1, "mod", "Test Mod", "Description", contentHash, false, "MIT")
      moderateUserContent(1, "approved")
      
      const result = moderateUserContent(1, "rejected")
      
      expect(result.success).toBe(false)
      expect(result.error).toBe(403) // ERR-INVALID-INPUT
    })
  })
  
  describe("Platform Metrics Tracking", () => {
    beforeEach(() => {
      const platforms = ["Steam"]
      createDistributionPlan(1, "Test Launch", "Description", platforms, mockBlockHeight + 1000)
    })
    
    it("should update platform metrics successfully", () => {
      const result = updatePlatformMetrics(1, "Steam", "monthly", 10000, 5000, 25000, 8, 150)
      
      expect(result.success).toBe(true)
      
      const metricsKey = `${1}-Steam-monthly`
      expect(contractState.platformMetrics.has(metricsKey)).toBe(true)
      
      const metricsData = contractState.platformMetrics.get(metricsKey)
      expect(metricsData.downloads).toBe(10000)
      expect(metricsData.activeUsers).toBe(5000)
      expect(metricsData.revenue).toBe(25000)
      expect(metricsData.rating).toBe(8)
      expect(metricsData.reviewCount).toBe(150)
    })
    
    it("should validate rating limits", () => {
      const result = updatePlatformMetrics(1, "Steam", "monthly", 1000, 500, 2500, 15, 50)
      
      expect(result.success).toBe(false)
      expect(result.error).toBe(403) // ERR-INVALID-INPUT
    })
  })
  
  // Mock functions
  function createDistributionPlan(projectId, title, description, targetPlatforms, launchDate) {
    if (!title || title.length === 0) return { success: false, error: 403 }
    if (targetPlatforms.length === 0) return { success: false, error: 403 }
    if (launchDate <= mockBlockHeight) return { success: false, error: 403 }
    
    const distributionId = contractState.nextDistributionId++
    contractState.distributionPlans.set(distributionId, {
      projectId,
      creator: mockTxSender,
      title,
      description,
      targetPlatforms,
      launchDate,
      coordinationStatus: "planning",
      totalPlatforms: targetPlatforms.length,
      activePlatforms: 0,
      creationDate: mockBlockHeight,
      isActive: true,
    })
    
    return { success: true, value: distributionId }
  }
  
  function configurePlatform(
      distributionId,
      platform,
      platformRequirements,
      revenueShare,
      minimumRating,
      contentGuidelines,
  ) {
    const distributionData = contractState.distributionPlans.get(distributionId)
    if (!distributionData) return { success: false, error: 402 }
    if (distributionData.creator !== mockTxSender) return { success: false, error: 400 }
    if (!distributionData.targetPlatforms.includes(platform)) return { success: false, error: 403 }
    if (revenueShare > 10000) return { success: false, error: 403 }
    if (minimumRating > 10) return { success: false, error: 403 }
    
    const configKey = `${distributionId}-${platform}`
    contractState.platformConfigurations.set(configKey, {
      platformRequirements,
      submissionDate: null,
      approvalDate: null,
      launchDate: null,
      status: "configured",
      platformContact: null,
      revenueShare,
      minimumRating,
      contentGuidelines,
      isLive: false,
    })
    
    return { success: true }
  }
  
  function submitToPlatform(distributionId, platform) {
    const distributionData = contractState.distributionPlans.get(distributionId)
    if (!distributionData || distributionData.creator !== mockTxSender) return { success: false, error: 400 }
    
    const configKey = `${distributionId}-${platform}`
    const platformData = contractState.platformConfigurations.get(configKey)
    if (!platformData || platformData.status !== "configured") return { success: false, error: 403 }
    
    platformData.submissionDate = mockBlockHeight
    platformData.status = "submitted"
    contractState.platformConfigurations.set(configKey, platformData)
    
    return { success: true }
  }
  
  function approvePlatformSubmission(distributionId, platform, platformContact) {
    const configKey = `${distributionId}-${platform}`
    const platformData = contractState.platformConfigurations.get(configKey)
    if (!platformData || platformData.status !== "submitted") return { success: false, error: 403 }
    
    platformData.approvalDate = mockBlockHeight
    platformData.status = "approved"
    platformData.platformContact = platformContact
    contractState.platformConfigurations.set(configKey, platformData)
    
    return { success: true }
  }
  
  function launchOnPlatform(distributionId, platform) {
    const distributionData = contractState.distributionPlans.get(distributionId)
    if (!distributionData || distributionData.creator !== mockTxSender) return { success: false, error: 400 }
    
    const configKey = `${distributionId}-${platform}`
    const platformData = contractState.platformConfigurations.get(configKey)
    if (!platformData || platformData.status !== "approved") return { success: false, error: 405 }
    if (mockBlockHeight < distributionData.launchDate) return { success: false, error: 403 }
    
    platformData.launchDate = mockBlockHeight
    platformData.status = "live"
    platformData.isLive = true
    contractState.platformConfigurations.set(configKey, platformData)
    
    distributionData.activePlatforms += 1
    distributionData.coordinationStatus = "active"
    contractState.distributionPlans.set(distributionId, distributionData)
    
    return { success: true }
  }
  
  function createMarketingCampaign(
      distributionId,
      campaignType,
      title,
      description,
      targetAudience,
      budget,
      startDate,
      endDate,
      platforms,
      metricsTarget,
  ) {
    const distributionData = contractState.distributionPlans.get(distributionId)
    if (!distributionData || distributionData.creator !== mockTxSender) return { success: false, error: 400 }
    if (!title || title.length === 0) return { success: false, error: 403 }
    if (endDate <= startDate) return { success: false, error: 403 }
    
    const campaignId = contractState.nextCampaignId++
    contractState.marketingCampaigns.set(campaignId, {
      distributionId,
      campaignType,
      title,
      description,
      targetAudience,
      budget,
      startDate,
      endDate,
      platforms,
      metricsTarget,
      currentReach: 0,
      engagementRate: 0,
      conversionRate: 0,
      status: "planned",
      isActive: false,
    })
    
    return { success: true, value: campaignId }
  }
  
  function submitFeedback(projectId, feedbackType, category, title, content, rating, platform) {
    if (!title || title.length === 0) return { success: false, error: 403 }
    if (!content || content.length === 0) return { success: false, error: 403 }
    if (rating <= 0 || rating > 10) return { success: false, error: 403 }
    
    const feedbackId = contractState.nextFeedbackId++
    contractState.playerFeedback.set(feedbackId, {
      projectId,
      player: mockTxSender,
      feedbackType,
      category,
      title,
      content,
      rating,
      platform,
      submissionDate: mockBlockHeight,
      status: "submitted",
      developerResponse: null,
      responseDate: null,
      isVerified: false,
      helpfulnessScore: 0,
    })
    
    // Update community metrics
    const metricsKey = `${projectId}-monthly`
    const existingMetrics = contractState.communityMetrics.get(metricsKey)
    if (existingMetrics) {
      existingMetrics.totalFeedback += 1
    } else {
      contractState.communityMetrics.set(metricsKey, {
        totalFeedback: 1,
        averageRating: 0,
        responseRate: 0,
        engagementScore: 0,
        communitySize: 1,
        activeContributors: 1,
        contentSubmissions: 0,
        periodStart: mockBlockHeight,
        periodEnd: mockBlockHeight + 4320,
        sentimentScore: 0,
      })
    }
    
    return { success: true, value: feedbackId }
  }
  
  function respondToFeedback(feedbackId, response) {
    const feedbackData = contractState.playerFeedback.get(feedbackId)
    if (!feedbackData) return { success: false, error: 402 }
    if (!response || response.length === 0) return { success: false, error: 403 }
    if (feedbackData.status !== "submitted") return { success: false, error: 403 }
    
    feedbackData.developerResponse = response
    feedbackData.responseDate = mockBlockHeight
    feedbackData.status = "responded"
    contractState.playerFeedback.set(feedbackId, feedbackData)
    
    return { success: true }
  }
  
  function submitUserContent(
      projectId,
      contentType,
      title,
      description,
      contentHash,
      attributionRequired,
      licenseType,
  ) {
    if (!title || title.length === 0) return { success: false, error: 403 }
    if (!description || description.length === 0) return { success: false, error: 403 }
    if (!contentHash || contentHash.length === 0) return { success: false, error: 403 }
    
    const contentId = contractState.nextContentId++
    contractState.userGeneratedContent.set(contentId, {
      projectId,
      creator: mockTxSender,
      contentType,
      title,
      description,
      contentHash,
      submissionDate: mockBlockHeight,
      approvalStatus: "pending",
      moderator: null,
      moderationDate: null,
      communityRating: 0,
      downloadCount: 0,
      attributionRequired,
      licenseType,
      isFeatured: false,
    })
    
    return { success: true, value: contentId }
  }
  
  function moderateUserContent(contentId, approvalStatus) {
    const contentData = contractState.userGeneratedContent.get(contentId)
    if (!contentData) return { success: false, error: 402 }
    if (contentData.approvalStatus !== "pending") return { success: false, error: 403 }
    
    contentData.approvalStatus = approvalStatus
    contentData.moderator = mockTxSender
    contentData.moderationDate = mockBlockHeight
    contractState.userGeneratedContent.set(contentId, contentData)
    
    return { success: true }
  }
  
  function updatePlatformMetrics(
      distributionId,
      platform,
      period,
      downloads,
      activeUsers,
      revenue,
      rating,
      reviewCount,
  ) {
    const distributionData = contractState.distributionPlans.get(distributionId)
    if (!distributionData || distributionData.creator !== mockTxSender) return { success: false, error: 400 }
    if (rating > 10) return { success: false, error: 403 }
    
    const metricsKey = `${distributionId}-${platform}-${period}`
    contractState.platformMetrics.set(metricsKey, {
      downloads,
      activeUsers,
      revenue,
      rating,
      reviewCount,
      retentionRate: 0,
      conversionRate: 0,
      periodStart: mockBlockHeight,
      periodEnd: mockBlockHeight + 4320,
      growthRate: 0,
    })
    
    return { success: true }
  }
})
