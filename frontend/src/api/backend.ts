/**
 * 后端API服务
 */

import axios, { type AxiosInstance, AxiosError } from 'axios'
import { config } from '@/config'
import type {
  GenerationSettings,
  GenerationProgressInfo
} from '@/types/tender'

class BackendAPIService {
  private client: AxiosInstance

  constructor() {
    this.client = axios.create({
      baseURL: config.api.baseURL,
      timeout: config.api.timeout,
      headers: {
        'Content-Type': 'application/json'
      }
    })

    // 请求拦截器
    this.client.interceptors.request.use(
      (config) => {
        console.log(`[Backend API] ${config.method?.toUpperCase()} ${config.url}`)
        return config
      },
      (error) => {
        console.error('[Backend API] Request error:', error)
        return Promise.reject(error)
      }
    )

    // 响应拦截器
    this.client.interceptors.response.use(
      (response) => {
        console.log(`[Backend API] Response received`)
        return response
      },
      (error: AxiosError) => {
        console.error('[Backend API] Response error:', error.response?.data || error.message)
        return Promise.reject(this.handleError(error))
      }
    )
  }

  private handleError(error: AxiosError): Error {
    if (error.response?.data) {
      const apiError = error.response.data as any
      return new Error(apiError.detail || apiError.message || `API Error: ${error.response.status}`)
    }
    return new Error(error.message || 'Network error')
  }

  /**
   * 健康检查
   */
  async healthCheck(): Promise<boolean> {
    try {
      const response = await this.client.get('/health')
      return response.status === 200
    } catch (error) {
      console.error('Health check failed:', error)
      return false
    }
  }

  /**
   * 上传项目文档
   */
  async uploadProject(project: {
    project_name: string
    file_name: string
    file_content: string // base64编码
    file_size: number
  }): Promise<{
    success: boolean
    dataset_id: string
    document_id: string
    message: string
  }> {
    const response = await this.client.post('/api/projects/upload', project)
    return response.data
  }

  /**
   * 生成大纲
   */
  async generateOutline(request: {
    project_name: string
    dataset_id: string
    document_id?: string
    settings: GenerationSettings
  }): Promise<{
    success: boolean
    outline: string
    stages: any[]
    generation_time: number
    message: string
  }> {
    const response = await this.client.post('/api/outline/generate', request)
    return response.data
  }

  /**
   * 生成内容（流式）
   */
  async generateContentStream(
    request: {
      project_name: string
      outline: string
      settings: GenerationSettings
      dataset_id?: string
      document_id?: string
    },
    onProgress: (progress: GenerationProgressInfo) => void
  ): Promise<string> {
    try {
      const response = await fetch(`${config.api.baseURL}/api/content/generate`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(request)
      })

      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`)
      }

      const reader = response.body?.getReader()
      if (!reader) {
        throw new Error('No response body reader available')
      }

      let finalContent = ''

      try {
        while (true) {
          const { done, value } = await reader.read()
          
          if (done) break

          const chunk = new TextDecoder().decode(value)
          const lines = chunk.split('\n')

          for (const line of lines) {
            if (line.startsWith('data: ')) {
              try {
                const data = JSON.parse(line.slice(6))
                
                // 转换为前端期望的格式
                const progressInfo: GenerationProgressInfo = {
                  stage: this.mapBackendStage(data.status),
                  progress: data.progress || 0,
                  message: data.message || '',
                  currentSegment: data.current_segment,
                  totalSegments: data.total_segments
                }

                onProgress(progressInfo)

                if (data.content) {
                  finalContent = data.content
                }

                if (data.status === 'completed') {
                  return finalContent
                } else if (data.status === 'error') {
                  throw new Error(data.error || 'Content generation failed')
                }
              } catch (parseError) {
                console.warn('Failed to parse SSE data:', parseError)
              }
            }
          }
        }
      } finally {
        reader.releaseLock()
      }

      return finalContent
    } catch (error) {
      console.error('Stream generation failed:', error)
      throw error
    }
  }

  /**
   * 映射后端状态到前端状态
   */
  private mapBackendStage(backendStatus: string): GenerationProgressInfo['stage'] {
    const statusMap: Record<string, GenerationProgressInfo['stage']> = {
      'processing': 'generation',
      'completed': 'completed',
      'error': 'generation'
    }
    return statusMap[backendStatus] || 'generation'
  }

  /**
   * 获取生成任务状态
   */
  async getGenerationStatus(taskId: string): Promise<{
    task_id: string
    status: string
    progress: number
    message: string
    content: string
    error?: string
  }> {
    const response = await this.client.get(`/api/content/status/${taskId}`)
    return response.data
  }

  /**
   * 取消生成任务
   */
  async cancelGeneration(taskId: string): Promise<{
    success: boolean
    message: string
  }> {
    const response = await this.client.delete(`/api/content/cancel/${taskId}`)
    return response.data
  }

  /**
   * 获取数据集列表
   */
  async listDatasets(): Promise<{
    success: boolean
    datasets: any[]
  }> {
    const response = await this.client.get('/api/datasets')
    return response.data
  }

  /**
   * 获取文档列表
   */
  async listDocuments(datasetId: string): Promise<{
    success: boolean
    documents: any[]
  }> {
    const response = await this.client.get(`/api/datasets/${datasetId}/documents`)
    return response.data
  }

  /**
   * 分步骤流程 - 开始（分析文档并生成大纲）
   */
  async stepwiseStart(request: {
    project_name: string
    dataset_id: string
    document_id?: string
  }): Promise<{
    success: boolean
    result: string
    type: string
    project_name: string
  }> {
    const response = await this.client.post('/api/stepwise-start', request)
    return response.data
  }

  /**
   * 分步骤流程 - 开始（带进度回调）
   */
  async stepwiseStartWithProgress(
    request: {
      project_name: string
      dataset_id: string
      document_id?: string
    },
    onProgress?: (progress: {
      stage: string
      message: string
      percentage: number
      details?: any
    }) => void
  ): Promise<{
    success: boolean
    result: string
    type: string
    project_name: string
  }> {
    return new Promise((resolve, reject) => {
      const startTime = Date.now()
      let progressInterval: NodeJS.Timeout
      
      // 模拟进度更新
      if (onProgress) {
        let currentProgress = 0
        let currentStage = 'starting'
        progressInterval = setInterval(() => {
          const elapsed = Date.now() - startTime
          if (elapsed < 30000) { // 前30秒
            currentStage = '文档分析'
            currentProgress = Math.min(25, (elapsed / 30000) * 25)
            onProgress({
              stage: currentStage,
              message: '正在分析招标文档，提取关键信息...',
              percentage: currentProgress
            })
          } else if (elapsed < 120000) { // 30秒-2分钟
            currentStage = '需求解析'
            currentProgress = 25 + Math.min(35, ((elapsed - 30000) / 90000) * 35)
            onProgress({
              stage: currentStage,
              message: '正在解析技术需求和评分标准...',
              percentage: currentProgress
            })
          } else if (elapsed < 240000) { // 2-4分钟
            currentStage = '大纲生成'
            currentProgress = 60 + Math.min(30, ((elapsed - 120000) / 120000) * 30)
            onProgress({
              stage: currentStage,
              message: '正在生成专业大纲结构...',
              percentage: currentProgress
            })
          } else { // 4分钟后
            currentStage = '优化完善'
            currentProgress = Math.min(95, 90 + ((elapsed - 240000) / 60000) * 5)
            onProgress({
              stage: currentStage,
              message: '正在优化大纲结构和内容...',
              percentage: currentProgress
            })
          }
        }, 2000) // 每2秒更新一次
      }

      // 实际API调用
      this.client.post('/api/stepwise-start', request)
        .then(response => {
          if (progressInterval) clearInterval(progressInterval)
          if (onProgress) {
            onProgress({
              stage: '完成',
              message: '大纲生成完成！',
              percentage: 100
            })
          }
          resolve(response.data)
        })
        .catch(error => {
          if (progressInterval) clearInterval(progressInterval)
          reject(error)
        })
    })
  }

  /**
   * 分步骤流程 - 生成内容（用户确认大纲后）
   */
  async stepwiseContent(request: {
    project_name: string
    outline: string
    settings: GenerationSettings
  }): Promise<{
    success: boolean
    result: string
    type: string
    project_name: string
  }> {
    const response = await this.client.post('/api/stepwise-content', request)
    return response.data
  }

  /**
   * 分步骤流程 - 生成内容（带进度回调）
   */
  async stepwiseContentWithProgress(
    request: {
      project_name: string
      outline: string
      settings: GenerationSettings
      dataset_id?: string
      document_id?: string
    },
    onProgress?: (progress: {
      stage: string
      message: string
      percentage: number
      details?: any
    }) => void
  ): Promise<{
    success: boolean
    result: string
    type: string
    project_name: string
  }> {
    return new Promise((resolve, reject) => {
      const startTime = Date.now()
      let progressInterval: NodeJS.Timeout
      
      // 模拟进度更新
      if (onProgress) {
        let currentProgress = 0
        let currentStage = 'starting'
        progressInterval = setInterval(() => {
          const elapsed = Date.now() - startTime
          if (elapsed < 20000) { // 前20秒
            currentStage = '内容规划'
            currentProgress = Math.min(15, (elapsed / 20000) * 15)
            onProgress({
              stage: currentStage,
              message: '正在分析大纲结构，规划内容撰写...',
              percentage: currentProgress
            })
          } else if (elapsed < 60000) { // 20秒-1分钟
            currentStage = '技术方案撰写'
            currentProgress = 15 + Math.min(40, ((elapsed - 20000) / 40000) * 40)
            onProgress({
              stage: currentStage,
              message: '正在撰写技术方案章节...',
              percentage: currentProgress
            })
          } else if (elapsed < 90000) { // 1-1.5分钟
            currentStage = '实施方案撰写'
            currentProgress = 55 + Math.min(25, ((elapsed - 60000) / 30000) * 25)
            onProgress({
              stage: currentStage,
              message: '正在撰写实施方案和服务保障...',
              percentage: currentProgress
            })
          } else { // 1.5分钟后
            currentStage = '内容优化'
            currentProgress = Math.min(95, 80 + ((elapsed - 90000) / 30000) * 15)
            onProgress({
              stage: currentStage,
              message: '正在优化内容质量和格式...',
              percentage: currentProgress
            })
          }
        }, 1500) // 每1.5秒更新一次
      }

      // 实际API调用
      this.client.post('/api/stepwise-content', request)
        .then(response => {
          if (progressInterval) clearInterval(progressInterval)
          if (onProgress) {
            onProgress({
              stage: '完成',
              message: '标书内容生成完成！',
              percentage: 100
            })
          }
          resolve(response.data)
        })
        .catch(error => {
          if (progressInterval) clearInterval(progressInterval)
          reject(error)
        })
    })
  }

  /**
   * 完整流水线
   */
  async fullPipeline(request: {
    project_name: string
    dataset_id: string
    document_id?: string
    settings: GenerationSettings
  }): Promise<{
    success: boolean
    result: string
    type: string
    project_name: string
  }> {
    const response = await this.client.post('/api/full-pipeline', request)
    return response.data
  }
}

// 导出单例实例
export const backendAPIService = new BackendAPIService()
export default backendAPIService