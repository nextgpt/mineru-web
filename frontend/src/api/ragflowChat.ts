import axios, { type AxiosInstance } from 'axios'
import { config } from '@/config'

// 流式响应处理器类型
export interface StreamHandler {
  onProgress?: (progress: number) => void
  onContent?: (content: string, isComplete: boolean) => void
  onError?: (error: Error) => void
}

// RAGFLOW聊天响应类型
export interface RAGFlowChatResponse {
  id: string
  choices: Array<{
    delta?: {
      content?: string
      role?: string
    }
    message?: {
      content: string
      role: string
    }
    finish_reason?: string
    index: number
  }>
  created: number
  model: string
  object: string
  usage?: {
    prompt_tokens: number
    completion_tokens: number
    total_tokens: number
  }
}

// 聊天助手创建请求
export interface CreateChatRequest {
  name: string
  dataset_ids: string[]
  llm?: {
    model_name?: string
    temperature?: number
    top_p?: number
    presence_penalty?: number
    frequency_penalty?: number
  }
  prompt?: {
    similarity_threshold?: number
    keywords_similarity_weight?: number
    top_n?: number
    prompt?: string
    empty_response?: string
    opener?: string
    show_quote?: boolean
    variables?: Array<{
      key: string
      optional: boolean
    }>
  }
}

// 聊天完成请求
export interface ChatCompletionRequest {
  model: string
  messages: Array<{
    role: 'system' | 'user' | 'assistant'
    content: string
  }>
  stream: boolean
}

class RAGFlowChatService {
  private client: AxiosInstance
  private chatCache: Map<string, string> = new Map()

  constructor() {
    this.client = axios.create({
      baseURL: config.ragflow.baseURL,
      timeout: 120000, // 2分钟超时，适合流式响应
      headers: {
        'Authorization': `Bearer ${config.ragflow.apiKey}`,
        'Content-Type': 'application/json'
      }
    })

    // 请求拦截器
    this.client.interceptors.request.use(
      (config) => {
        console.log(`[RAGFLOW-CHAT] ${config.method?.toUpperCase()} ${config.url}`)
        return config
      },
      (error) => {
        console.error('[RAGFLOW-CHAT] Request error:', error)
        return Promise.reject(error)
      }
    )
  }

  /**
   * 创建聊天助手
   */
  async createChatAssistant(request: CreateChatRequest): Promise<{ id: string; name: string }> {
    try {
      console.log('[RAGFLOW-CHAT] Creating chat assistant with request:', JSON.stringify(request, null, 2))
      
      const response = await this.client.post('/api/v1/chats', request)
      
      console.log('[RAGFLOW-CHAT] Create chat response:', JSON.stringify(response.data, null, 2))
      
      if (response.data.code !== 0) {
        const errorMsg = response.data.message || 'Failed to create chat assistant'
        console.error('[RAGFLOW-CHAT] Create chat failed with code:', response.data.code, 'message:', errorMsg)
        throw new Error(errorMsg)
      }

      const chatData = response.data.data
      console.log('[RAGFLOW-CHAT] Chat assistant created successfully:', chatData.id)
      
      return {
        id: chatData.id,
        name: chatData.name
      }
    } catch (error) {
      console.error('[RAGFLOW-CHAT] Create chat assistant failed:', error)
      
      // 提供更详细的错误信息
      if (error instanceof Error) {
        if (error.message.includes('knowledge')) {
          throw new Error(`创建聊天助手失败: 配置参数错误 - ${error.message}`)
        }
        throw new Error(`创建聊天助手失败: ${error.message}`)
      }
      
      throw new Error('创建聊天助手失败: 未知错误')
    }
  }

  /**
   * 流式聊天完成
   */
  async streamChatCompletion(
    chatId: string,
    messages: Array<{ role: 'system' | 'user' | 'assistant'; content: string }>,
    handler: StreamHandler
  ): Promise<string> {
    try {
      const request: ChatCompletionRequest = {
        model: 'ragflow-model', // RAGFLOW会自动解析
        messages,
        stream: true
      }

      console.log('[RAGFLOW-CHAT] Starting stream chat completion:', { 
        chatId, 
        messages: messages.length,
        messageContent: messages[0]?.content?.substring(0, 200) + '...'
      })

      const url = `${config.ragflow.baseURL}/api/v1/chats_openai/${chatId}/chat/completions`
      console.log('[RAGFLOW-CHAT] Request URL:', url)
      console.log('[RAGFLOW-CHAT] Request body:', JSON.stringify(request, null, 2))

      const response = await fetch(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${config.ragflow.apiKey}`
        },
        body: JSON.stringify(request)
      })

      console.log('[RAGFLOW-CHAT] Response status:', response.status, response.statusText)
      
      if (!response.ok) {
        const errorText = await response.text()
        console.error('[RAGFLOW-CHAT] Error response:', errorText)
        throw new Error(`HTTP ${response.status}: ${response.statusText} - ${errorText}`)
      }

      if (!response.body) {
        throw new Error('Response body is null')
      }

      console.log('[RAGFLOW-CHAT] Starting to read response stream...')

      const reader = response.body.getReader()
      const decoder = new TextDecoder()
      let fullContent = ''
      let buffer = ''

      try {
        while (true) {
          const { done, value } = await reader.read()
          
          if (done) {
            break
          }

          // 解码数据块
          const chunk = decoder.decode(value, { stream: true })
          buffer += chunk

          // 处理可能包含多个JSON对象的数据块
          const lines = buffer.split('\n')
          buffer = lines.pop() || '' // 保留最后一个可能不完整的行

          for (const line of lines) {
            const trimmedLine = line.trim()
            if (!trimmedLine || trimmedLine === 'data: [DONE]') {
              continue
            }

            // 移除 "data: " 前缀
            const jsonStr = trimmedLine.startsWith('data: ') 
              ? trimmedLine.slice(6) 
              : trimmedLine

            if (!jsonStr) continue

            try {
              const data: RAGFlowChatResponse = JSON.parse(jsonStr)
              
              if (data.choices && data.choices.length > 0) {
                const choice = data.choices[0]
                const content = choice.delta?.content || choice.message?.content || ''
                
                if (content) {
                  fullContent += content
                  handler.onContent?.(fullContent, false)
                }

                // 检查是否完成
                if (choice.finish_reason === 'stop') {
                  handler.onContent?.(fullContent, true)
                  console.log('[RAGFLOW-CHAT] Stream completed, total length:', fullContent.length)
                  return fullContent
                }
              }
            } catch (parseError) {
              console.warn('[RAGFLOW-CHAT] Failed to parse JSON:', jsonStr, parseError)
              // 继续处理其他行，不中断流
            }
          }
        }

        // 处理剩余的buffer
        if (buffer.trim()) {
          try {
            const data: RAGFlowChatResponse = JSON.parse(buffer.trim())
            if (data.choices && data.choices.length > 0) {
              const choice = data.choices[0]
              const content = choice.delta?.content || choice.message?.content || ''
              if (content) {
                fullContent += content
              }
            }
          } catch (parseError) {
            console.warn('[RAGFLOW-CHAT] Failed to parse final buffer:', buffer, parseError)
          }
        }

        handler.onContent?.(fullContent, true)
        return fullContent

      } finally {
        reader.releaseLock()
      }

    } catch (error) {
      console.error('[RAGFLOW-CHAT] Stream chat completion failed:', error)
      handler.onError?.(error as Error)
      throw new Error(`流式聊天完成失败: ${(error as Error).message}`)
    }
  }

  /**
   * 非流式聊天完成（备用方案）
   */
  async chatCompletion(
    chatId: string,
    messages: Array<{ role: 'system' | 'user' | 'assistant'; content: string }>
  ): Promise<string> {
    try {
      const request: ChatCompletionRequest = {
        model: 'ragflow-model',
        messages,
        stream: false
      }

      console.log('[RAGFLOW-CHAT] Non-stream chat request:', {
        chatId,
        messages: messages.length,
        messageContent: messages[0]?.content?.substring(0, 200) + '...'
      })

      const response = await this.client.post(`/api/v1/chats_openai/${chatId}/chat/completions`, request)

      console.log('[RAGFLOW-CHAT] Non-stream chat response:', {
        status: response.status,
        data: response.data
      })

      // 检查RAGFLOW API响应格式
      if (response.data.code !== undefined) {
        // RAGFLOW格式响应
        if (response.data.code !== 0) {
          throw new Error(response.data.message || 'Chat completion failed')
        }
        const content = response.data.data || ''
        console.log('[RAGFLOW-CHAT] Non-stream completion (RAGFLOW format), length:', content.length)
        return content
      } else if (response.data.choices) {
        // OpenAI格式响应
        const content = response.data.choices?.[0]?.message?.content || ''
        console.log('[RAGFLOW-CHAT] Non-stream completion (OpenAI format), length:', content.length)
        return content
      } else {
        // 未知格式，尝试直接使用data
        const content = typeof response.data === 'string' ? response.data : JSON.stringify(response.data)
        console.log('[RAGFLOW-CHAT] Non-stream completion (unknown format), length:', content.length)
        return content
      }
    } catch (error) {
      console.error('[RAGFLOW-CHAT] Chat completion failed:', error)
      
      // 提供更详细的错误信息
      if (error instanceof Error) {
        if (error.message.includes('timeout')) {
          throw new Error(`聊天完成超时，请重试`)
        } else if (error.message.includes('network')) {
          throw new Error(`网络连接失败，请检查网络`)
        } else {
          throw new Error(`聊天完成失败: ${error.message}`)
        }
      }
      
      throw new Error('聊天完成失败: 未知错误')
    }
  }

  /**
   * 删除聊天助手
   */
  async deleteChatAssistant(chatId: string): Promise<void> {
    try {
      const response = await this.client.delete('/api/v1/chats', {
        data: { ids: [chatId] }
      })

      if (response.data.code !== 0) {
        throw new Error(response.data.message || 'Failed to delete chat assistant')
      }

      console.log('[RAGFLOW-CHAT] Chat assistant deleted:', chatId)
    } catch (error) {
      console.error('[RAGFLOW-CHAT] Delete chat assistant failed:', error)
      // 删除失败不抛出错误，避免影响主流程
    }
  }

  /**
   * 获取或创建用于特定文档大纲生成的聊天助手
   */
  async getOrCreateDocumentChatAssistant(datasetId: string, documentId: string, documentName: string): Promise<string> {
    const cacheKey = `doc_chat_${documentId}`
    
    // 清理缓存以避免旧配置问题
    if (this.chatCache.has(cacheKey)) {
      console.log(`[RAGFLOW-CHAT] Clearing cached chat assistant for document: ${documentName}`)
      this.chatCache.delete(cacheKey)
    }

    try {
      const chatRequest: CreateChatRequest = {
        name: `${documentName}_分析助手_${Date.now()}`,
        dataset_ids: [datasetId],
        llm: {
          temperature: 0.3,
          top_p: 0.8,
          presence_penalty: 0.2,
          frequency_penalty: 0.3
        }
      }

      console.log(`[RAGFLOW-CHAT] Creating chat assistant for document: ${documentName} (${documentId})`)
      console.log(`[RAGFLOW-CHAT] Chat request:`, JSON.stringify(chatRequest, null, 2))
      
      const chat = await this.createChatAssistant(chatRequest)
      this.chatCache.set(cacheKey, chat.id)
      
      console.log(`[RAGFLOW-CHAT] Document chat assistant created: ${chat.id}`)
      return chat.id
    } catch (error) {
      console.error(`[RAGFLOW-CHAT] Failed to create document chat assistant for ${documentName}:`, error)
      throw error
    }
  }

  /**
   * 获取或创建用于大纲生成的聊天助手（向后兼容）
   */
  async getOrCreateOutlineChatAssistant(datasetIds: string[]): Promise<string> {
    const cacheKey = `outline_chat_${datasetIds.join('_')}`
    
    // 清理缓存以避免旧配置问题
    if (this.chatCache.has(cacheKey)) {
      console.log(`[RAGFLOW-CHAT] Clearing cached outline chat assistant`)
      this.chatCache.delete(cacheKey)
    }

    try {
      const chatRequest: CreateChatRequest = {
        name: `大纲生成助手_${Date.now()}`,
        dataset_ids: datasetIds,
        llm: {
          temperature: 0.3,
          top_p: 0.8,
          presence_penalty: 0.2,
          frequency_penalty: 0.3
        }
      }

      const chat = await this.createChatAssistant(chatRequest)
      this.chatCache.set(cacheKey, chat.id)
      
      return chat.id
    } catch (error) {
      console.error('[RAGFLOW-CHAT] Failed to create outline chat assistant:', error)
      throw error
    }
  }

  /**
   * 清理聊天缓存
   */
  clearChatCache(): void {
    this.chatCache.clear()
    console.log('[RAGFLOW-CHAT] Chat cache cleared')
  }
}

// 导出单例实例
export const ragflowChatService = new RAGFlowChatService()
export default ragflowChatService