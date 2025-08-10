import axios, { type AxiosInstance, AxiosError } from 'axios'
import { config } from '@/config'
import type {
  DeepSeekChatMessage,
  DeepSeekChatRequest,
  DeepSeekChatResponse,
  GenerationSettings,
  OutlineSection,
  OutlineSegment,
  GeneratedSegment,
  GenerationProgressInfo
} from '@/types/tender'

class DeepSeekService {
  private client: AxiosInstance

  constructor() {
    this.client = axios.create({
      baseURL: config.deepseek.baseURL,
      timeout: config.deepseek.timeout,
      headers: {
        'Authorization': `Bearer ${config.deepseek.apiKey}`,
        'Content-Type': 'application/json'
      }
    })

    // 请求拦截器
    this.client.interceptors.request.use(
      (config) => {
        console.log(`[DeepSeek] ${config.method?.toUpperCase()} ${config.url}`)
        return config
      },
      (error) => {
        console.error('[DeepSeek] Request error:', error)
        return Promise.reject(error)
      }
    )

    // 响应拦截器
    this.client.interceptors.response.use(
      (response) => {
        console.log(`[DeepSeek] Response received`)
        return response
      },
      (error: AxiosError) => {
        console.error('[DeepSeek] Response error:', error.response?.data || error.message)
        return Promise.reject(this.handleError(error))
      }
    )
  }

  private handleError(error: AxiosError): Error {
    if (error.response?.data) {
      const apiError = error.response.data as any
      return new Error(apiError.error?.message || apiError.message || `API Error: ${error.response.status}`)
    }
    return new Error(error.message || 'Network error')
  }

  /**
   * 生成聊天完成
   */
  async createChatCompletion(messages: DeepSeekChatMessage[], options?: {
    maxTokens?: number
    temperature?: number
    stream?: boolean
  }): Promise<DeepSeekChatResponse> {
    const request: DeepSeekChatRequest = {
      model: config.deepseek.model,
      messages,
      max_tokens: options?.maxTokens || config.deepseek.maxTokens,
      temperature: options?.temperature || config.deepseek.temperature,
      stream: options?.stream || false
    }

    const response = await this.client.post<DeepSeekChatResponse>('/v1/chat/completions', request)
    return response.data
  }

  /**
   * 生成标书内容（智能分段版本）
   */
  async generateContent(outline: string, settings: GenerationSettings, onProgress?: (progress: GenerationProgressInfo) => void): Promise<string> {
    // 检查API key配置
    if (!config.deepseek.apiKey || config.deepseek.apiKey === '') {
      console.warn('DeepSeek API key not configured, using mock generation')
      return this.generateMockContent(outline, settings, onProgress)
    }

    try {
      // 智能分段处理
      onProgress?.({ stage: 'segmentation', progress: 10, message: '正在分析大纲结构...' })
      const segments = this.intelligentSegmentation(outline)
      
      // 并发生成内容
      onProgress?.({ stage: 'generation', progress: 20, message: '开始分段生成内容...', totalSegments: segments.length })
      const generatedSegments = await this.concurrentGeneration(segments, settings, onProgress)
      
      // 质量检查和格式化
      onProgress?.({ stage: 'quality_check', progress: 80, message: '正在进行质量检查...' })
      const checkedSegments = await this.qualityCheck(generatedSegments, settings)
      
      // 合并结果
      onProgress?.({ stage: 'merging', progress: 95, message: '正在合并生成结果...' })
      const result = this.mergeSegments(checkedSegments)
      
      onProgress?.({ stage: 'completed', progress: 100, message: '内容生成完成' })
      return result
    } catch (error) {
      console.error('DeepSeek API generation failed, falling back to mock:', error)
      return this.generateMockContent(outline, settings, onProgress)
    }
  }

  /**
   * 模拟内容生成（用于测试和API key未配置时）
   */
  private async generateMockContent(outline: string, settings: GenerationSettings, onProgress?: (progress: GenerationProgressInfo) => void): Promise<string> {
    // 模拟进度更新
    onProgress?.({ stage: 'segmentation', progress: 10, message: '正在分析大纲结构...' })
    await this.delay(500)
    
    onProgress?.({ stage: 'generation', progress: 30, message: '开始生成内容...', totalSegments: 5 })
    await this.delay(1000)
    
    onProgress?.({ stage: 'generation', progress: 60, message: '正在生成第3/5个段落...', currentSegment: 3, totalSegments: 5 })
    await this.delay(1000)
    
    onProgress?.({ stage: 'quality_check', progress: 80, message: '正在进行质量检查...' })
    await this.delay(500)
    
    onProgress?.({ stage: 'merging', progress: 95, message: '正在合并生成结果...' })
    await this.delay(300)
    
    onProgress?.({ stage: 'completed', progress: 100, message: '内容生成完成' })
    
    // 生成基于大纲的模拟内容
    return this.createMockContentFromOutline(outline, settings)
  }

  /**
   * 基于大纲创建模拟内容
   */
  private createMockContentFromOutline(outline: string, settings: GenerationSettings): string {
    const lines = outline.split('\n').filter(line => line.trim())
    let content = `# 标书内容\n\n> 注意：当前使用模拟生成模式。要使用真实的AI生成功能，请配置DeepSeek API密钥。\n\n`
    
    for (const line of lines) {
      const trimmedLine = line.trim()
      if (!trimmedLine) continue
      
      const level = this.detectTitleLevel(trimmedLine)
      
      if (level > 0) {
        // 这是一个标题
        content += `\n## ${trimmedLine}\n\n`
        
        // 根据标题生成相应的模拟内容
        const mockContent = this.generateMockSectionContent(trimmedLine, settings)
        content += mockContent + '\n\n'
      } else {
        // 这是内容要点，展开为段落
        content += `### ${trimmedLine}\n\n`
        content += this.expandContentPoint(trimmedLine, settings) + '\n\n'
      }
    }
    
    content += `\n---\n\n**生成信息：**\n- 生成模式：模拟生成\n- 篇幅设置：${this.getSettingLabel(settings.length)}\n- 质量设置：${this.getSettingLabel(settings.quality)}\n- 生成时间：${new Date().toLocaleString()}\n\n*要获得真实的AI生成内容，请在环境变量中配置 VITE_DEEPSEEK_API_KEY*`
    
    return content
  }

  /**
   * 生成模拟章节内容
   */
  private generateMockSectionContent(title: string, settings: GenerationSettings): string {
    const baseContent = this.getSectionBaseContent(title)
    
    // 根据篇幅设置调整内容长度
    const lengthMultiplier = this.getLengthMultiplier(settings.length)
    const expandedContent = this.expandContent(baseContent, lengthMultiplier)
    
    // 根据质量设置调整内容专业度
    if (settings.quality === 'expert') {
      return this.enhanceContentProfessionalism(expandedContent)
    }
    
    return expandedContent
  }

  /**
   * 获取章节基础内容
   */
  private getSectionBaseContent(title: string): string {
    const lowerTitle = title.toLowerCase()
    
    if (lowerTitle.includes('技术方案') || lowerTitle.includes('技术')) {
      return `本技术方案基于先进的技术架构设计，采用模块化、可扩展的系统架构。主要技术特点包括：

1. **系统架构设计**
   - 采用分布式微服务架构
   - 支持高并发、高可用性
   - 具备良好的扩展性和维护性

2. **核心技术选型**
   - 使用业界领先的技术栈
   - 确保系统稳定性和安全性
   - 支持未来技术升级和扩展

3. **技术优势**
   - 成熟稳定的技术方案
   - 丰富的项目实施经验
   - 专业的技术团队支持`
    }
    
    if (lowerTitle.includes('实施方案') || lowerTitle.includes('实施')) {
      return `本项目实施方案经过精心设计，确保项目按时、按质、按量完成。实施计划包括：

1. **项目启动阶段**
   - 项目团队组建
   - 需求确认和细化
   - 项目计划制定

2. **开发实施阶段**
   - 系统设计和开发
   - 功能模块实现
   - 集成测试验证

3. **部署上线阶段**
   - 系统部署配置
   - 用户培训支持
   - 正式上线运行`
    }
    
    if (lowerTitle.includes('服务方案') || lowerTitle.includes('服务')) {
      return `我们提供全方位的服务保障，确保项目成功实施和稳定运行：

1. **项目服务**
   - 专业的项目管理团队
   - 完善的服务流程体系
   - 及时的沟通反馈机制

2. **技术服务**
   - 7×24小时技术支持
   - 快速响应服务承诺
   - 专业的运维保障团队

3. **培训服务**
   - 系统操作培训
   - 管理员培训
   - 定期技术交流`
    }
    
    if (lowerTitle.includes('质量保证') || lowerTitle.includes('质量')) {
      return `我们建立了完善的质量保证体系，确保项目交付质量：

1. **质量管理体系**
   - ISO质量管理标准
   - 严格的质量控制流程
   - 多层次质量检查机制

2. **测试保障**
   - 全面的测试计划
   - 多种测试方法结合
   - 严格的验收标准

3. **质量监控**
   - 实时质量监控
   - 定期质量评估
   - 持续改进机制`
    }
    
    // 默认内容
    return `针对${title}，我们制定了详细的方案：

1. **方案概述**
   - 基于项目需求分析
   - 结合行业最佳实践
   - 确保方案的可行性和有效性

2. **具体措施**
   - 采用科学的方法论
   - 配备专业的执行团队
   - 建立完善的保障机制

3. **预期效果**
   - 满足项目目标要求
   - 提供优质的解决方案
   - 确保项目成功实施`
  }

  /**
   * 展开内容要点
   */
  private expandContentPoint(point: string, settings: GenerationSettings): string {
    const baseExpansion = `关于"${point}"，我们的具体方案如下：

本方案充分考虑了项目的实际需求和技术特点，采用成熟可靠的解决方案。通过详细的分析和设计，确保能够满足项目的各项要求。

主要特点包括：
- 技术方案成熟稳定
- 实施过程可控可管
- 服务保障全面到位
- 质量标准严格执行

我们将严格按照项目要求，确保该部分内容的高质量交付。`

    if (settings.length === 'short') {
      return `${point}的实施方案已经过充分论证，具备良好的可行性和有效性。我们将采用专业的方法和工具，确保该部分工作的顺利完成。`
    }
    
    return baseExpansion
  }

  /**
   * 获取篇幅倍数
   */
  private getLengthMultiplier(length: string): number {
    switch (length) {
      case 'short': return 0.5
      case 'medium': return 1.0
      case 'medium-long': return 1.5
      case 'long': return 2.0
      case 'extra-long': return 3.0
      default: return 1.0
    }
  }

  /**
   * 扩展内容
   */
  private expandContent(content: string, multiplier: number): string {
    if (multiplier <= 1.0) {
      return content
    }
    
    // 简单的内容扩展逻辑
    const sections = content.split('\n\n')
    const expandedSections = sections.map(section => {
      if (section.trim().startsWith('-') || section.trim().startsWith('*')) {
        // 列表项，添加更多详细说明
        return section + '\n   - 具备丰富的实施经验和成功案例\n   - 采用业界领先的方法和工具\n   - 确保高质量的交付成果'
      }
      return section
    })
    
    return expandedSections.join('\n\n')
  }

  /**
   * 增强内容专业性
   */
  private enhanceContentProfessionalism(content: string): string {
    // 添加更多专业术语和详细说明
    return content.replace(/方案/g, '解决方案')
                 .replace(/技术/g, '先进技术')
                 .replace(/系统/g, '信息系统')
                 .replace(/服务/g, '专业服务')
  }

  /**
   * 获取设置标签
   */
  private getSettingLabel(value: string): string {
    const labels: Record<string, string> = {
      'short': '简洁版',
      'medium': '标准版',
      'medium-long': '详细版',
      'long': '完整版',
      'extra-long': '全面版',
      'expert': '专家级',
      'standard': '标准级'
    }
    return labels[value] || value
  }

  /**
   * 延迟函数
   */
  private delay(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms))
  }

  /**
   * 根据篇幅设置获取最大token数
   */
  private getMaxTokensByLength(length: 'short' | 'medium' | 'medium-long' | 'long' | 'extra-long'): number {
    switch (length) {
      case 'short':
        return 2048
      case 'medium':
        return 3072
      case 'medium-long':
        return 3584
      case 'long':
        return 4096
      case 'extra-long':
        return 4096
      default:
        return 3072
    }
  }

  /**
   * 构建系统提示词
   */
  private buildSystemPrompt(settings: GenerationSettings): string {
    const qualityPrompt = settings.quality === 'expert' 
      ? '你是一位资深的投标专家，具有丰富的标书撰写经验。请以专业、严谨的语言风格撰写标书内容。'
      : '你是一位标书撰写助手，请以清晰、规范的语言风格撰写标书内容。'

    const lengthPrompt = {
      short: '请生成简洁明了的标书内容，重点突出核心要点。',
      medium: '请生成详细完整的标书内容，包含必要的说明和论证。',
      'medium-long': '请生成较为详细的标书内容，包含充分的分析和论证。',
      long: '请生成全面深入的标书内容，包含详细的分析、论证和实施方案。',
      'extra-long': '请生成极其详细的标书内容，包含全面的分析、深入的论证和完整的实施方案。'
    }[settings.length]

    return `${qualityPrompt}\n\n${lengthPrompt}\n\n请确保生成的内容：
1. 结构清晰，逻辑严密
2. 语言专业，表达准确
3. 符合招标文件要求
4. 突出技术优势和服务特色
5. 格式规范，便于阅读`
  }

  /**
   * 智能分段算法
   */
  private intelligentSegmentation(outline: string): OutlineSegment[] {
    const segments: OutlineSegment[] = []
    
    // 按章节分割（基于标题层级）
    const sections = this.extractSections(outline)
    
    for (const section of sections) {
      // 根据内容复杂度和长度进一步分段
      const subSegments = this.splitByComplexity(section)
      segments.push(...subSegments)
    }
    
    return segments
  }

  /**
   * 提取章节结构
   */
  private extractSections(outline: string): OutlineSection[] {
    const lines = outline.split('\n')
    const sections: OutlineSection[] = []
    let currentSection: OutlineSection | null = null
    
    for (const line of lines) {
      const trimmedLine = line.trim()
      if (!trimmedLine) continue
      
      // 检测标题层级（基于#号或数字编号）
      const titleLevel = this.detectTitleLevel(trimmedLine)
      
      if (titleLevel > 0) {
        // 保存上一个章节
        if (currentSection) {
          sections.push(currentSection)
        }
        
        // 创建新章节
        currentSection = {
          title: trimmedLine,
          level: titleLevel,
          content: '',
          priority: this.calculateSectionPriority(trimmedLine)
        }
      } else if (currentSection) {
        // 添加内容到当前章节
        currentSection.content += (currentSection.content ? '\n' : '') + trimmedLine
      }
    }
    
    // 添加最后一个章节
    if (currentSection) {
      sections.push(currentSection)
    }
    
    return sections
  }

  /**
   * 检测标题层级
   */
  private detectTitleLevel(line: string): number {
    // 检测Markdown风格标题
    const markdownMatch = line.match(/^(#{1,6})\s/)
    if (markdownMatch) {
      return markdownMatch[1].length
    }
    
    // 检测数字编号
    const numberMatch = line.match(/^(\d+\.)+/)
    if (numberMatch) {
      return numberMatch[0].split('.').length - 1
    }
    
    // 检测中文编号
    const chineseMatch = line.match(/^[一二三四五六七八九十]+[、．]/)
    if (chineseMatch) {
      return 1
    }
    
    return 0
  }

  /**
   * 计算章节优先级
   */
  private calculateSectionPriority(title: string): number {
    const highPriorityKeywords = ['技术方案', '实施方案', '服务方案', '质量保证', '项目管理']
    const mediumPriorityKeywords = ['团队介绍', '经验案例', '售后服务', '培训支持']
    
    const lowerTitle = title.toLowerCase()
    
    for (const keyword of highPriorityKeywords) {
      if (lowerTitle.includes(keyword)) return 3
    }
    
    for (const keyword of mediumPriorityKeywords) {
      if (lowerTitle.includes(keyword)) return 2
    }
    
    return 1
  }

  /**
   * 根据复杂度分段
   */
  private splitByComplexity(section: OutlineSection): OutlineSegment[] {
    const segments: OutlineSegment[] = []
    const maxSegmentLength = 1500 // 单个段落最大长度
    
    if (section.content.length <= maxSegmentLength) {
      // 内容较短，作为单个段落
      segments.push({
        id: this.generateSegmentId(),
        title: section.title,
        content: section.content,
        priority: section.priority,
        estimatedTokens: this.estimateTokens(section.content),
        dependencies: []
      })
    } else {
      // 内容较长，需要进一步分段
      const subParts = this.splitLongContent(section.content, maxSegmentLength)
      
      subParts.forEach((part, index) => {
        segments.push({
          id: this.generateSegmentId(),
          title: `${section.title} (第${index + 1}部分)`,
          content: part,
          priority: section.priority,
          estimatedTokens: this.estimateTokens(part),
          dependencies: index > 0 ? [segments[segments.length - 1].id] : []
        })
      })
    }
    
    return segments
  }

  /**
   * 分割长内容
   */
  private splitLongContent(content: string, maxLength: number): string[] {
    const parts: string[] = []
    const paragraphs = content.split('\n')
    let currentPart = ''
    
    for (const paragraph of paragraphs) {
      if ((currentPart + paragraph).length > maxLength && currentPart) {
        parts.push(currentPart.trim())
        currentPart = paragraph
      } else {
        currentPart += (currentPart ? '\n' : '') + paragraph
      }
    }
    
    if (currentPart) {
      parts.push(currentPart.trim())
    }
    
    return parts
  }

  /**
   * 并发生成内容
   */
  private async concurrentGeneration(segments: OutlineSegment[], settings: GenerationSettings, onProgress?: (progress: GenerationProgressInfo) => void): Promise<GeneratedSegment[]> {
    const maxConcurrency = 3 // 最大并发数
    const results: GeneratedSegment[] = []
    let completedCount = 0
    
    // 按优先级排序
    const sortedSegments = [...segments].sort((a, b) => b.priority - a.priority)
    
    // 分批处理
    for (let i = 0; i < sortedSegments.length; i += maxConcurrency) {
      const batch = sortedSegments.slice(i, i + maxConcurrency)
      
      // 并发生成当前批次
      const batchPromises = batch.map(segment => this.generateSegmentContent(segment, settings))
      const batchResults = await Promise.allSettled(batchPromises)
      
      // 处理结果
      batchResults.forEach((result, index) => {
        const segment = batch[index]
        completedCount++
        
        if (result.status === 'fulfilled') {
          results.push({
            ...segment,
            generatedContent: result.value,
            status: 'completed',
            generationTime: Date.now()
          })
        } else {
          console.error(`Segment ${segment.id} generation failed:`, result.reason)
          results.push({
            ...segment,
            generatedContent: `生成失败: ${result.reason}`,
            status: 'error',
            generationTime: Date.now()
          })
        }
        
        // 更新进度
        const progress = 20 + Math.floor((completedCount / sortedSegments.length) * 60)
        onProgress?.({ 
          stage: 'generation', 
          progress, 
          message: `正在生成第${completedCount}/${sortedSegments.length}个段落...`,
          currentSegment: completedCount,
          totalSegments: sortedSegments.length
        })
      })
    }
    
    return results
  }

  /**
   * 生成单个段落内容
   */
  private async generateSegmentContent(segment: OutlineSegment, settings: GenerationSettings): Promise<string> {
    const maxTokens = Math.min(this.getMaxTokensByLength(settings.length), segment.estimatedTokens * 2)
    const temperature = settings.quality === 'expert' ? 0.3 : 0.7
    const systemPrompt = this.buildSystemPrompt(settings)
    
    const messages: DeepSeekChatMessage[] = [
      {
        role: 'system',
        content: systemPrompt
      },
      {
        role: 'user',
        content: `请根据以下大纲段落生成详细的标书内容：

标题：${segment.title}
内容要点：
${segment.content}

要求：
1. 内容要详实、专业
2. 结构清晰、逻辑严密
3. 符合标书写作规范
4. 突出技术优势和特色`
      }
    ]

    const response = await this.createChatCompletion(messages, {
      maxTokens,
      temperature
    })

    return response.choices?.[0]?.message?.content || ''
  }

  /**
   * 质量检查
   */
  private async qualityCheck(segments: GeneratedSegment[], settings: GenerationSettings): Promise<GeneratedSegment[]> {
    const checkedSegments: GeneratedSegment[] = []
    
    for (const segment of segments) {
      if (segment.status === 'error') {
        checkedSegments.push(segment)
        continue
      }
      
      // 检查内容质量
      const qualityScore = this.assessContentQuality(segment.generatedContent)
      
      if (qualityScore < 0.6 && settings.quality === 'expert') {
        // 质量不达标，重新生成
        try {
          const improvedContent = await this.improveContent(segment, settings)
          checkedSegments.push({
            ...segment,
            generatedContent: improvedContent,
            qualityScore
          })
        } catch (error) {
          console.error(`Failed to improve segment ${segment.id}:`, error)
          checkedSegments.push(segment)
        }
      } else {
        checkedSegments.push({
          ...segment,
          qualityScore
        })
      }
    }
    
    return checkedSegments
  }

  /**
   * 评估内容质量
   */
  private assessContentQuality(content: string): number {
    let score = 0.5 // 基础分数
    
    // 长度检查
    if (content.length > 200) score += 0.1
    if (content.length > 500) score += 0.1
    
    // 结构检查
    if (content.includes('\n\n')) score += 0.1 // 有段落分隔
    if (content.match(/\d+[\.、]/)) score += 0.1 // 有编号列表
    
    // 专业词汇检查
    const professionalTerms = ['技术方案', '实施', '质量保证', '服务', '管理', '优势', '特色']
    const termCount = professionalTerms.filter(term => content.includes(term)).length
    score += Math.min(termCount * 0.05, 0.2)
    
    return Math.min(score, 1.0)
  }

  /**
   * 改进内容质量
   */
  private async improveContent(segment: GeneratedSegment, settings: GenerationSettings): Promise<string> {
    const messages: DeepSeekChatMessage[] = [
      {
        role: 'system',
        content: '你是一位资深的标书写作专家，请帮助改进以下内容的质量和专业性。'
      },
      {
        role: 'user',
        content: `请改进以下标书内容，使其更加专业、详实和有说服力：

原内容：
${segment.generatedContent}

改进要求：
1. 增强专业性和技术深度
2. 完善逻辑结构
3. 突出竞争优势
4. 确保内容完整性`
      }
    ]

    const response = await this.createChatCompletion(messages, {
      maxTokens: this.getMaxTokensByLength(settings.length),
      temperature: 0.3
    })

    return response.choices?.[0]?.message?.content || segment.generatedContent
  }

  /**
   * 合并段落结果
   */
  private mergeSegments(segments: GeneratedSegment[]): string {
    // 按原始顺序排序
    const sortedSegments = segments.sort((a, b) => {
      // 简单的排序逻辑，实际可能需要更复杂的依赖关系处理
      return a.id.localeCompare(b.id)
    })
    
    let mergedContent = ''
    
    for (const segment of sortedSegments) {
      if (segment.status === 'completed') {
        mergedContent += `\n\n## ${segment.title}\n\n${segment.generatedContent}`
      } else {
        mergedContent += `\n\n## ${segment.title}\n\n[生成失败: ${segment.generatedContent}]`
      }
    }
    
    return mergedContent.trim()
  }

  /**
   * 估算token数量
   */
  private estimateTokens(text: string): number {
    // 简单估算：中文字符约等于1个token，英文单词约等于1个token
    const chineseChars = (text.match(/[\u4e00-\u9fa5]/g) || []).length
    const englishWords = (text.match(/[a-zA-Z]+/g) || []).length
    return chineseChars + englishWords
  }

  /**
   * 生成段落ID
   */
  private generateSegmentId(): string {
    return `segment_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`
  }



  /**
   * 流式生成内容（用于实时显示生成进度）
   */
  async generateContentStream(
    outline: string, 
    settings: GenerationSettings,
    onChunk: (chunk: string) => void
  ): Promise<string> {
    const maxTokens = this.getMaxTokensByLength(settings.length)
    const temperature = settings.quality === 'expert' ? 0.3 : 0.7
    const systemPrompt = this.buildSystemPrompt(settings)

    const messages: DeepSeekChatMessage[] = [
      {
        role: 'system',
        content: systemPrompt
      },
      {
        role: 'user',
        content: `请根据以下大纲内容生成详细的标书内容：\n\n${outline}`
      }
    ]

    // 注意：这里需要实现流式处理，当前为简化版本
    const response = await this.createChatCompletion(messages, {
      maxTokens,
      temperature,
      stream: false
    })

    const content = response.choices?.[0]?.message?.content || ''
    onChunk(content)
    return content
  }
}

// 导出单例实例
export const deepseekService = new DeepSeekService()
export default deepseekService