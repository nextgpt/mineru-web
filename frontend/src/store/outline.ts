import { defineStore } from 'pinia'
import { 
  type OutlineGenerationState, 
  type OutlineStage, 
  type TenderProject,
  type GenerationSettings 
} from '@/types/tender'
import { ragflowService } from '@/api/ragflow'
import { ragflowChatService } from '@/api/ragflowChat'

// 五阶段提示词定义
const OUTLINE_STAGES: Omit<OutlineStage, 'result' | 'status' | 'startTime' | 'endTime' | 'error' | 'progress' | 'streamContent' | 'isExpanded'>[] = [
  {
    id: 1,
    title: '项目需求概况生成',
    prompt: '请深入理解项目的技术/服务需求并总结成概况概要，不超过300字。要求：1）准确提取核心技术需求；2）突出项目关键特点；3）语言简洁专业。'
  },
  {
    id: 2,
    title: '需求重要性分析',
    prompt: '请通过行业理解和项目的技术/服务需求分析，根据甲方需求的关注程度将技术/服务需求分为：关键需求、重要需求、一般需求。特别注意请忽略商务需求内容。要求：1）分类准确合理；2）每类需求列举具体内容；3）说明分类依据。'
  },
  {
    id: 3,
    title: '评分项内容分析',
    prompt: '逐行分析和锁定具体的评分项内容，分点输出得分点、得分分数，内容要求（内容要求必须原文输出，不能伪造数字或要求）。要求：1）准确识别所有评分项；2）完整提取评分标准；3）保持原文准确性。'
  },
  {
    id: 4,
    title: '评分策略分析',
    prompt: '输出客观评分项、主观评分项、主观评分项整体应答策略逻辑、技术方案重点应答评分项及原因。要求：1）清晰区分客观和主观评分项；2）提供具体应答策略；3）说明重点关注原因。'
  },
  {
    id: 5,
    title: '最终大纲整合',
    prompt: '根据前四个阶段的内容整合输出技术/服务方案大纲。要求：1）结构完整清晰；2）涵盖所有关键要点；3）符合招标要求；4）便于后续详细展开。请按照标准的技术方案大纲格式输出。'
  }
]

export const useOutlineStore = defineStore('outline', {
  state: (): OutlineGenerationState => ({
    currentStage: 0,
    stages: OUTLINE_STAGES.map(stage => ({
      ...stage,
      result: '',
      status: 'pending',
      progress: 0,
      streamContent: '',
      isExpanded: false
    })),
    isGenerating: false,
    finalOutline: '',
    error: undefined
  }),

  getters: {
    // 当前阶段信息
    currentStageInfo: (state) => {
      if (state.currentStage === 0) return null
      return state.stages[state.currentStage - 1]
    },

    // 已完成的阶段数量
    completedStagesCount: (state) => {
      return state.stages.filter(stage => stage.status === 'completed').length
    },

    // 生成进度百分比
    progressPercentage(): number {
      return Math.round((this.completedStagesCount / this.stages.length) * 100)
    },

    // 是否所有阶段都已完成
    isAllStagesCompleted: (state) => {
      return state.stages.every(stage => stage.status === 'completed')
    },

    // 是否有错误发生
    hasError: (state) => {
      return state.stages.some(stage => stage.status === 'error') || !!state.error
    },

    // 获取错误信息
    errorMessages: (state) => {
      const stageErrors = state.stages
        .filter(stage => stage.status === 'error' && stage.error)
        .map(stage => `阶段${stage.id}: ${stage.error}`)
      
      if (state.error) {
        stageErrors.push(state.error)
      }
      
      return stageErrors
    }
  },

  actions: {
    // 开始生成大纲
    async startGeneration(project: TenderProject, settings: GenerationSettings) {
      console.log('[OUTLINE] Starting outline generation for project:', project.name)
      console.log('[OUTLINE] Settings:', settings)
      
      // 验证项目数据
      const validation = this.validateProject(project)
      if (!validation.valid) {
        throw new Error(validation.error)
      }

      // 清理可能存在的异常状态
      this.cleanupStageData()
      
      // 清理聊天助手缓存以避免旧配置问题
      ragflowChatService.clearChatCache()

      this.resetState()
      this.isGenerating = true
      this.error = undefined

      try {
        // 依次执行五个阶段
        for (let i = 0; i < this.stages.length; i++) {
          const stageNumber = i + 1
          console.log(`[OUTLINE] Starting stage ${stageNumber}/${this.stages.length}`)
          
          await this.executeStage(stageNumber, project, settings)
          
          // 如果某个阶段失败，记录错误但继续尝试后续阶段
          if (this.stages[i].status === 'error') {
            console.warn(`[OUTLINE] Stage ${stageNumber} failed, but continuing with next stages`)
            // 可以选择是否继续执行后续阶段
            // break; // 如果要停止后续执行，取消注释这行
          }
        }

        // 检查是否有足够的成功阶段来生成最终大纲
        const completedStages = this.stages.filter(stage => stage.status === 'completed')
        
        if (completedStages.length >= 3) { // 至少需要3个阶段成功
          // 如果第五阶段成功，使用第五阶段的结果
          if (this.stages[4].status === 'completed') {
            this.finalOutline = this.stages[4].result
          } else {
            // 否则基于已完成的阶段生成综合大纲
            this.finalOutline = this.generateFallbackOutline(completedStages)
          }
          
          console.log('[OUTLINE] Final outline generated successfully')
        } else {
          throw new Error(`生成失败：只有${completedStages.length}个阶段成功完成，至少需要3个阶段`)
        }
        
      } catch (error) {
        console.error('[OUTLINE] Outline generation failed:', error)
        this.error = error instanceof Error ? error.message : '大纲生成过程中发生未知错误'
        throw error
      } finally {
        this.isGenerating = false
        this.currentStage = 0
        console.log('[OUTLINE] Outline generation process completed')
      }
    },

    // 生成备用大纲（当第五阶段失败时）
    generateFallbackOutline(completedStages: OutlineStage[]): string {
      console.log('[OUTLINE] Generating fallback outline from completed stages')
      
      let outline = '技术/服务方案大纲\n'
      outline += '（基于已完成阶段的综合分析）\n\n'
      
      completedStages.forEach(stage => {
        outline += `## ${stage.title}\n\n`
        
        // 提取每个阶段结果的关键信息
        const stageContent = stage.result
          .split('\n')
          .filter(line => line.trim().length > 0)
          .slice(0, 10) // 取前10行关键内容
          .join('\n')
        
        outline += `${stageContent}\n\n`
      })
      
      outline += '---\n'
      outline += `基于${completedStages.length}个成功完成的分析阶段生成\n`
      outline += `生成时间：${new Date().toLocaleString()}`
      
      return outline
    },

    // 执行单个阶段
    async executeStage(stageNumber: number, project: TenderProject, settings: GenerationSettings) {
      const stageIndex = stageNumber - 1
      const stage = this.stages[stageIndex]
      
      this.currentStage = stageNumber
      stage.status = 'processing'
      stage.startTime = Date.now()
      stage.error = undefined

      try {
        // 使用 RAGFLOW API 进行内容检索
        const result = await this.executeStageWithRAGFlow(stage, project, settings)
        
        stage.result = result
        stage.status = 'completed'
        stage.endTime = Date.now()
        
        console.log(`[OUTLINE] Stage ${stageNumber} completed successfully`)
      } catch (error) {
        console.error(`[OUTLINE] Stage ${stageNumber} execution failed:`, error)
        stage.status = 'error'
        stage.error = error instanceof Error ? error.message : `阶段${stageNumber}执行失败`
        stage.endTime = Date.now()
        throw error // 重新抛出错误以便上层处理
      }
    },

    // 使用 RAGFLOW 聊天助手执行阶段
    async executeStageWithRAGFlow(stage: OutlineStage, project: TenderProject, settings: GenerationSettings): Promise<string> {
      console.log(`[OUTLINE] Executing stage ${stage.id}: ${stage.title}`)
      console.log(`[OUTLINE] Using prompt: ${stage.prompt}`)
      console.log(`[OUTLINE] Project: ${project.name}`)
      console.log(`[OUTLINE] Document ID: ${project.documentId}`)

      try {
        // 重置阶段状态
        stage.progress = 0
        stage.streamContent = ''
        
        // 步骤1: 创建或获取文档专用聊天助手 (0-20%)
        stage.progress = 10
        console.log(`[OUTLINE] Stage ${stage.id}: Creating document chat assistant...`)
        
        let chatId: string
        if (project.documentId) {
          // 为特定文档创建聊天助手
          chatId = await ragflowChatService.getOrCreateDocumentChatAssistant(
            ragflowService.getFixedDatasetId(),
            project.documentId,
            project.fileName
          )
        } else {
          // 向后兼容：使用通用聊天助手
          chatId = await ragflowChatService.getOrCreateOutlineChatAssistant([ragflowService.getFixedDatasetId()])
        }
        
        stage.progress = 20
        console.log(`[OUTLINE] Stage ${stage.id}: Using chat assistant: ${chatId}`)
        
        // 步骤2: 构建详细的分析问题 (20-30%)
        const detailedQuestion = this.buildDetailedQuestion(stage, project, settings)
        stage.progress = 30
        
        // 步骤3: 使用流式聊天获取大模型回答 (30-100%)
        console.log(`[OUTLINE] Stage ${stage.id}: Starting streaming chat...`)
        
        const finalContent = await this.executeStreamingChat(stage, chatId, detailedQuestion)
        
        console.log(`[OUTLINE] Stage ${stage.id} completed, finalContent length: ${finalContent?.length || 0}`)
        console.log(`[OUTLINE] Stage ${stage.id} streamContent length: ${stage.streamContent?.length || 0}`)
        
        // 确保返回有效内容
        const result = finalContent || stage.streamContent
        if (!result || result.trim().length === 0) {
          console.error(`[OUTLINE] Stage ${stage.id} no content generated, trying fallback`)
          return await this.fallbackToNonStreamChat(stage, chatId, detailedQuestion)
        }
        return result
        
      } catch (error) {
        console.error(`[OUTLINE] Stage ${stage.id} execution error:`, error)
        throw new Error(`阶段${stage.id}执行失败: ${(error as Error).message}`)
      }
    },

    // 构建详细的分析问题
    buildDetailedQuestion(stage: OutlineStage, project: TenderProject, settings: GenerationSettings): string {
      return `请基于"${project.fileName}"招标文档的具体内容，进行以下分析：

## 分析任务
${stage.prompt}

## 项目信息
- 项目名称：${project.name}
- 招标文档：${project.fileName}
- 生成设置：篇幅${this.getSettingLabel(settings.length)}，质量${this.getSettingLabel(settings.quality)}

## 分析要求
1. 请仔细阅读和理解招标文档的相关内容
2. 基于文档实际内容进行深入分析
3. 输出要结构化、条理清晰
4. 重点突出关键信息和要求
5. 语言专业、简洁明了
6. 确保分析结果与该招标文档高度相关

请严格按照上述分析任务进行输出，不要包含与该招标文档无关的内容。`
    },

    // 执行流式聊天
    async executeStreamingChat(stage: OutlineStage, chatId: string, question: string): Promise<string> {
      const messages = [
        {
          role: 'user' as const,
          content: question
        }
      ]

      let finalContent = ''
      const startProgress = 30
      const endProgress = 100

      console.log(`[OUTLINE] Stage ${stage.id}: Sending message to chat ${chatId}`)
      console.log(`[OUTLINE] Stage ${stage.id}: Question length: ${question.length}`)

      try {
        finalContent = await ragflowChatService.streamChatCompletion(chatId, messages, {
          onProgress: (progress) => {
            // 将进度映射到30-100%区间
            const mappedProgress = startProgress + (progress * (endProgress - startProgress) / 100)
            stage.progress = Math.min(mappedProgress, 95)
            console.log(`[OUTLINE] Stage ${stage.id}: Progress ${mappedProgress}%`)
          },
          onContent: (content, isComplete) => {
            console.log(`[OUTLINE] Stage ${stage.id}: Content update, length: ${content.length}, complete: ${isComplete}`)
            stage.streamContent = content
            if (isComplete) {
              stage.progress = 100
              finalContent = content
            }
          },
          onError: (error) => {
            console.error(`[OUTLINE] Stage ${stage.id} streaming error:`, error)
            throw error
          }
        })

        console.log(`[OUTLINE] Stage ${stage.id}: Stream completed, final content length: ${finalContent.length}`)
        return finalContent
      } catch (error) {
        console.error(`[OUTLINE] Stage ${stage.id} streaming failed:`, error)
        // 如果流式聊天失败，尝试非流式聊天
        return await this.fallbackToNonStreamChat(stage, chatId, question)
      }
    },

    // 回退到非流式聊天
    async fallbackToNonStreamChat(stage: OutlineStage, chatId: string, question: string): Promise<string> {
      console.log(`[OUTLINE] Stage ${stage.id}: Falling back to non-stream chat`)
      
      try {
        const messages = [
          {
            role: 'user' as const,
            content: question
          }
        ]

        const result = await ragflowChatService.chatCompletion(chatId, messages)
        stage.progress = 100
        stage.streamContent = result
        
        return result
      } catch (error) {
        console.error(`[OUTLINE] Stage ${stage.id} fallback chat failed:`, error)
        return this.generateErrorFallback(stage, error as Error)
      }
    },

    // 生成错误回退内容
    generateErrorFallback(stage: OutlineStage, error: Error): string {
      stage.progress = 100
      
      const fallbackContent = `# ${stage.title}

## 分析任务
${stage.prompt}

## 错误信息
生成过程中遇到问题：${error.message}

## 建议
1. 请检查网络连接是否正常
2. 确认招标文档已正确上传和解析
3. 点击"重试"按钮重新生成
4. 如问题持续，请联系技术支持

请重试以获取基于招标文档的详细分析结果。`

      stage.streamContent = fallbackContent
      return fallbackContent
    },



    // 格式化阶段结果
    formatStageResult(stage: OutlineStage, ragflowData: any, settings: GenerationSettings): string {
      const chunks = ragflowData.chunks || []
      
      if (chunks.length === 0) {
        return `阶段${stage.id}：${stage.title}\n\n未找到相关内容，请检查文档是否已正确解析。`
      }

      // 根据阶段类型和设置格式化结果
      let result = `阶段${stage.id}：${stage.title}\n\n`
      
      // 添加设置信息
      result += `生成设置：篇幅${this.getSettingLabel(settings.length)}，质量${this.getSettingLabel(settings.quality)}\n\n`
      
      // 根据不同阶段采用不同的格式化策略
      switch (stage.id) {
        case 1: // 项目需求概况生成
          result += this.formatRequirementOverview(chunks)
          break
        case 2: // 需求重要性分析
          result += this.formatRequirementPriority(chunks)
          break
        case 3: // 评分项内容分析
          result += this.formatScoringItems(chunks)
          break
        case 4: // 评分策略分析
          result += this.formatScoringStrategy(chunks)
          break
        case 5: // 最终大纲整合
          result += this.formatFinalOutline(chunks)
          break
        default:
          result += this.formatGenericResult(chunks)
      }
      
      // 添加数据来源信息
      result += `\n\n---\n数据来源：基于${chunks.length}个文档片段的智能分析`
      
      return result
    },

    // 格式化需求概况
    formatRequirementOverview(chunks: any[]): string {
      const topChunks = chunks
        .sort((a, b) => b.similarity - a.similarity)
        .slice(0, 3)
      
      let overview = '项目技术/服务需求概况：\n\n'
      
      topChunks.forEach((chunk, index) => {
        const content = chunk.content.trim()
        if (content.length > 200) {
          overview += `${index + 1}. ${content.substring(0, 200)}...\n\n`
        } else {
          overview += `${index + 1}. ${content}\n\n`
        }
      })
      
      return overview
    },

    // 格式化需求重要性分析
    formatRequirementPriority(chunks: any[]): string {
      let analysis = '需求重要性分析：\n\n'
      
      analysis += '基于文档内容分析，将技术/服务需求分类如下：\n\n'
      
      // 简单的关键词匹配来分类需求
      const keyRequirements: string[] = []
      const importantRequirements: string[] = []
      const generalRequirements: string[] = []
      
      chunks.forEach(chunk => {
        const content = chunk.content.toLowerCase()
        if (content.includes('必须') || content.includes('关键') || content.includes('核心') || content.includes('重要')) {
          keyRequirements.push(chunk.content.trim().substring(0, 100))
        } else if (content.includes('应当') || content.includes('建议') || content.includes('优先')) {
          importantRequirements.push(chunk.content.trim().substring(0, 100))
        } else {
          generalRequirements.push(chunk.content.trim().substring(0, 100))
        }
      })
      
      if (keyRequirements.length > 0) {
        analysis += '**关键需求：**\n'
        keyRequirements.slice(0, 3).forEach((req, index) => {
          analysis += `${index + 1}. ${req}...\n`
        })
        analysis += '\n'
      }
      
      if (importantRequirements.length > 0) {
        analysis += '**重要需求：**\n'
        importantRequirements.slice(0, 3).forEach((req, index) => {
          analysis += `${index + 1}. ${req}...\n`
        })
        analysis += '\n'
      }
      
      if (generalRequirements.length > 0) {
        analysis += '**一般需求：**\n'
        generalRequirements.slice(0, 2).forEach((req, index) => {
          analysis += `${index + 1}. ${req}...\n`
        })
      }
      
      return analysis
    },

    // 格式化评分项内容
    formatScoringItems(chunks: any[]): string {
      let scoring = '评分项内容分析：\n\n'
      
      const scoringChunks = chunks.filter(chunk => {
        const content = chunk.content.toLowerCase()
        return content.includes('分') || content.includes('评分') || content.includes('得分') || 
               content.includes('评价') || content.includes('标准')
      })
      
      if (scoringChunks.length === 0) {
        scoring += '未找到明确的评分项内容，建议检查文档中的评分标准部分。\n\n'
        scoring += '基于文档内容推测的可能评分项：\n'
        chunks.slice(0, 3).forEach((chunk, index) => {
          scoring += `${index + 1}. ${chunk.content.trim().substring(0, 150)}...\n\n`
        })
      } else {
        scoring += '识别到的评分项内容：\n\n'
        scoringChunks.slice(0, 5).forEach((chunk, index) => {
          scoring += `**评分项${index + 1}：**\n${chunk.content.trim()}\n\n`
        })
      }
      
      return scoring
    },

    // 格式化评分策略
    formatScoringStrategy(chunks: any[]): string {
      let strategy = '评分策略分析：\n\n'
      
      // 分析客观和主观评分项
      const objectiveItems: string[] = []
      const subjectiveItems: string[] = []
      
      chunks.forEach(chunk => {
        const content = chunk.content.toLowerCase()
        if (content.includes('技术参数') || content.includes('规格') || content.includes('指标') || 
            content.includes('数量') || content.includes('配置')) {
          objectiveItems.push(chunk.content.trim().substring(0, 120))
        } else if (content.includes('方案') || content.includes('经验') || content.includes('能力') || 
                   content.includes('服务') || content.includes('质量')) {
          subjectiveItems.push(chunk.content.trim().substring(0, 120))
        }
      })
      
      if (objectiveItems.length > 0) {
        strategy += '**客观评分项：**\n'
        objectiveItems.slice(0, 3).forEach((item, index) => {
          strategy += `${index + 1}. ${item}...\n`
        })
        strategy += '\n'
      }
      
      if (subjectiveItems.length > 0) {
        strategy += '**主观评分项：**\n'
        subjectiveItems.slice(0, 3).forEach((item, index) => {
          strategy += `${index + 1}. ${item}...\n`
        })
        strategy += '\n'
      }
      
      strategy += '**主观评分项应答策略：**\n'
      strategy += '1. 突出技术优势和创新点\n'
      strategy += '2. 强调项目经验和成功案例\n'
      strategy += '3. 详细阐述服务保障措施\n'
      strategy += '4. 体现对项目需求的深度理解\n\n'
      
      strategy += '**技术方案重点应答评分项：**\n'
      strategy += '基于文档分析，建议重点关注以下评分项进行详细应答...\n'
      
      return strategy
    },

    // 格式化最终大纲
    formatFinalOutline(chunks: any[]): string {
      let outline = '技术/服务方案大纲：\n\n'
      
      outline += '基于前四个阶段的分析，整合形成以下技术/服务方案大纲：\n\n'
      
      outline += '## 1. 项目理解与需求分析\n'
      outline += '- 项目背景与目标\n'
      outline += '- 核心需求识别\n'
      outline += '- 技术难点分析\n\n'
      
      outline += '## 2. 技术方案设计\n'
      outline += '- 总体架构设计\n'
      outline += '- 关键技术选型\n'
      outline += '- 创新点与优势\n\n'
      
      outline += '## 3. 实施方案\n'
      outline += '- 实施计划与里程碑\n'
      outline += '- 资源配置方案\n'
      outline += '- 风险控制措施\n\n'
      
      outline += '## 4. 服务保障\n'
      outline += '- 质量保证体系\n'
      outline += '- 售后服务承诺\n'
      outline += '- 培训与支持\n\n'
      
      outline += '## 5. 项目团队与经验\n'
      outline += '- 核心团队介绍\n'
      outline += '- 相关项目经验\n'
      outline += '- 成功案例展示\n\n'
      
      // 添加基于文档内容的具体要点
      outline += '## 6. 针对性应答要点\n'
      const topChunks = chunks.sort((a, b) => b.similarity - a.similarity).slice(0, 3)
      topChunks.forEach((chunk, index) => {
        outline += `- 要点${index + 1}：${chunk.content.trim().substring(0, 100)}...\n`
      })
      
      return outline
    },

    // 格式化通用结果
    formatGenericResult(chunks: any[]): string {
      let result = '分析结果：\n\n'
      
      chunks.slice(0, 5).forEach((chunk, index) => {
        result += `${index + 1}. ${chunk.content.trim()}\n\n`
      })
      
      return result
    },

    // 获取设置标签
    getSettingLabel(value: string): string {
      const labels: Record<string, string> = {
        'short': '短篇',
        'medium': '中篇', 
        'medium-long': '中长篇',
        'long': '长篇',
        'extra-long': '超长篇',
        'expert': '专家写作',
        'standard': '标准写作'
      }
      return labels[value] || value
    },

    // 重试失败的阶段
    async retryStage(stageNumber: number, project: TenderProject, settings: GenerationSettings) {
      if (stageNumber < 1 || stageNumber > this.stages.length) {
        throw new Error('无效的阶段编号')
      }

      console.log(`[OUTLINE] Retrying stage ${stageNumber}`)
      
      const stage = this.stages[stageNumber - 1]
      stage.status = 'pending'
      stage.result = ''
      stage.error = undefined
      stage.startTime = undefined
      stage.endTime = undefined

      try {
        await this.executeStage(stageNumber, project, settings)
        
        // 如果重试成功且是最后一个阶段，更新最终大纲
        if (stageNumber === 5 && this.stages[4].status === 'completed') {
          this.finalOutline = this.stages[4].result
        }
        
        console.log(`[OUTLINE] Stage ${stageNumber} retry successful`)
      } catch (error) {
        console.error(`[OUTLINE] Stage ${stageNumber} retry failed:`, error)
        throw error
      }
    },

    // 重试所有失败的阶段
    async retryFailedStages(project: TenderProject, settings: GenerationSettings) {
      const failedStages = this.stages.filter(stage => stage.status === 'error')
      
      if (failedStages.length === 0) {
        throw new Error('没有失败的阶段需要重试')
      }

      console.log(`[OUTLINE] Retrying ${failedStages.length} failed stages`)
      
      for (const stage of failedStages) {
        try {
          await this.retryStage(stage.id, project, settings)
        } catch (error) {
          console.error(`[OUTLINE] Failed to retry stage ${stage.id}:`, error)
          // 继续重试其他阶段，不中断流程
        }
      }
    },

    // 重置状态
    resetState() {
      this.currentStage = 0
      this.isGenerating = false
      this.finalOutline = ''
      this.error = undefined
      
      this.stages.forEach(stage => {
        stage.result = ''
        stage.status = 'pending'
        stage.startTime = undefined
        stage.endTime = undefined
        stage.error = undefined
        stage.progress = 0
        stage.streamContent = ''
        stage.isExpanded = false
      })
    },

    // 停止生成
    stopGeneration() {
      this.isGenerating = false
      this.currentStage = 0
      
      // 将正在处理的阶段标记为错误
      const processingStage = this.stages.find(stage => stage.status === 'processing')
      if (processingStage) {
        processingStage.status = 'error'
        processingStage.error = '用户取消操作'
        processingStage.endTime = Date.now()
      }
    },

    // 获取阶段执行时间
    getStageExecutionTime(stageNumber: number): number | null {
      const stage = this.stages[stageNumber - 1]
      if (stage.startTime && stage.endTime) {
        return stage.endTime - stage.startTime
      }
      return null
    },

    // 获取总执行时间
    getTotalExecutionTime(): number | null {
      const completedStages = this.stages.filter(stage => 
        stage.status === 'completed' && stage.startTime && stage.endTime
      )
      
      if (completedStages.length === 0) return null
      
      const startTimes = completedStages.map(stage => stage.startTime!).filter(Boolean)
      const endTimes = completedStages.map(stage => stage.endTime!).filter(Boolean)
      
      if (startTimes.length === 0 || endTimes.length === 0) return null
      
      return Math.max(...endTimes) - Math.min(...startTimes)
    },

    // 导出大纲结果
    exportOutlineResults() {
      return {
        finalOutline: this.finalOutline,
        stages: this.stages.map(stage => ({
          id: stage.id,
          title: stage.title,
          result: stage.result,
          status: stage.status,
          executionTime: this.getStageExecutionTime(stage.id)
        })),
        totalExecutionTime: this.getTotalExecutionTime(),
        completedAt: new Date().toISOString()
      }
    },

    // 从导出数据恢复状态
    restoreFromExport(exportData: any) {
      if (exportData.finalOutline) {
        this.finalOutline = exportData.finalOutline
      }
      
      if (exportData.stages && Array.isArray(exportData.stages)) {
        exportData.stages.forEach((exportedStage: any, index: number) => {
          if (index < this.stages.length) {
            this.stages[index].result = exportedStage.result || ''
            this.stages[index].status = exportedStage.status || 'pending'
          }
        })
      }
    },

    // 验证项目数据
    validateProject(project: TenderProject): { valid: boolean; error?: string } {
      if (!project) {
        return { valid: false, error: '项目数据不存在' }
      }

      if (!project.id) {
        return { valid: false, error: '项目ID不存在' }
      }

      if (!project.fileName) {
        return { valid: false, error: '项目文件名不存在' }
      }

      if (project.status !== 'ready' && project.status !== 'completed') {
        return { 
          valid: false, 
          error: `项目状态不正确：${project.status}，需要为 'ready' 或 'completed'` 
        }
      }

      // 检查是否有文档ID，这对于特定文档检索很重要
      if (!project.documentId) {
        console.warn('[OUTLINE] Project missing documentId, will use dataset-level retrieval')
        // 不阻止执行，但会记录警告
      }

      return { valid: true }
    },

    // 获取生成统计信息
    getGenerationStats() {
      const completedCount = this.completedStagesCount
      const totalTime = this.getTotalExecutionTime()
      const hasErrors = this.hasError
      const errorCount = this.stages.filter(stage => stage.status === 'error').length
      
      return {
        completedStages: completedCount,
        totalStages: this.stages.length,
        completionRate: Math.round((completedCount / this.stages.length) * 100),
        totalExecutionTime: totalTime,
        hasErrors,
        errorCount,
        isComplete: this.isAllStagesCompleted,
        hasFinalOutline: !!this.finalOutline
      }
    },

    // 清理过期的阶段数据
    cleanupStageData() {
      this.stages.forEach(stage => {
        if (stage.status === 'processing') {
          // 清理可能卡住的处理状态
          stage.status = 'error'
          stage.error = '处理超时或异常中断'
          stage.endTime = Date.now()
          stage.progress = 0
          stage.streamContent = ''
        }
      })
    },

    // 切换阶段展开状态
    toggleStageExpansion(stageId: number) {
      const stage = this.stages.find(s => s.id === stageId)
      if (stage) {
        stage.isExpanded = !stage.isExpanded
      }
    },

    // 展开所有阶段
    expandAllStages() {
      this.stages.forEach(stage => {
        stage.isExpanded = true
      })
    },

    // 收起所有阶段
    collapseAllStages() {
      this.stages.forEach(stage => {
        stage.isExpanded = false
      })
    }
  }
})