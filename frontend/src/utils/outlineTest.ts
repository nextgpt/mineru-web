// 大纲生成功能测试工具

import { ragflowChatService } from '@/api/ragflowChat'
import { ragflowService } from '@/api/ragflow'
import type { TenderProject, GenerationSettings } from '@/types/tender'

// 测试项目数据
const mockProject: TenderProject = {
  id: 'test-project-001',
  name: '测试招标项目',
  fileName: 'test-tender.pdf',
  fileSize: 1024 * 1024, // 1MB
  uploadTime: new Date().toISOString(),
  status: 'ready',
  lastModified: new Date().toISOString()
}

// 测试生成设置
const mockSettings: GenerationSettings = {
  length: 'medium',
  quality: 'standard',
  includeImages: true,
  imageQuality: 'standard',
  includeTables: true,
  tableStyle: 'simple'
}

// 使用mockSettings避免未使用警告
console.log('Mock settings loaded:', mockSettings)

// 测试单个阶段的流式生成
export async function testStageGeneration(stageId: number, prompt: string): Promise<void> {
  console.log(`[TEST] Testing stage ${stageId}: ${prompt}`)
  
  try {
    // 获取聊天助手
    const chatId = await ragflowChatService.getOrCreateOutlineChatAssistant([
      ragflowService.getFixedDatasetId()
    ])
    
    console.log(`[TEST] Chat assistant created: ${chatId}`)
    
    // 构建测试消息
    const messages = [
      {
        role: 'user' as const,
        content: `${prompt}

项目信息：
- 项目名称：${mockProject.name}
- 文件名：${mockProject.fileName}
- 生成设置：篇幅中等，质量标准

请根据招标文档内容进行分析，确保回答准确、专业、结构化。`
      }
    ]
    
    let streamContent = ''
    let progressUpdates = 0
    
    // 执行流式生成
    const result = await ragflowChatService.streamChatCompletion(chatId, messages, {
      onProgress: (progress) => {
        progressUpdates++
        console.log(`[TEST] Progress: ${progress}%`)
      },
      onContent: (content, isComplete) => {
        streamContent = content
        console.log(`[TEST] Content update (${content.length} chars), complete: ${isComplete}`)
        if (isComplete) {
          console.log(`[TEST] Final content: ${content.substring(0, 200)}...`)
        }
      },
      onError: (error) => {
        console.error(`[TEST] Stream error:`, error)
      }
    })
    
    console.log(`[TEST] Stage ${stageId} completed successfully`)
    console.log(`[TEST] Result length: ${result.length}`)
    console.log(`[TEST] Progress updates: ${progressUpdates}`)
    console.log(`[TEST] Stream content length: ${streamContent.length}`)
    
  } catch (error) {
    console.error(`[TEST] Stage ${stageId} failed:`, error)
    throw error
  }
}

// 测试所有阶段
export async function testAllStages(): Promise<void> {
  const stages = [
    {
      id: 1,
      title: '项目需求概况生成',
      prompt: '请深入理解项目的技术/服务需求并总结成概况概要，不超过300字。'
    },
    {
      id: 2,
      title: '需求重要性分析',
      prompt: '请通过行业理解和项目的技术/服务需求分析，根据甲方需求的关注程度将技术/服务需求分为：关键需求、重要需求、一般需求。'
    }
  ]
  
  console.log('[TEST] Starting all stages test...')
  
  for (const stage of stages) {
    try {
      await testStageGeneration(stage.id, stage.prompt)
      console.log(`[TEST] Stage ${stage.id} passed`)
      
      // 等待1秒再执行下一个阶段
      await new Promise(resolve => setTimeout(resolve, 1000))
      
    } catch (error) {
      console.error(`[TEST] Stage ${stage.id} failed:`, error)
      break
    }
  }
  
  console.log('[TEST] All stages test completed')
}

// 测试聊天助手创建和删除
export async function testChatAssistantLifecycle(): Promise<void> {
  console.log('[TEST] Testing chat assistant lifecycle...')
  
  try {
    // 创建聊天助手
    const chatId = await ragflowChatService.getOrCreateOutlineChatAssistant([
      ragflowService.getFixedDatasetId()
    ])
    
    console.log(`[TEST] Chat assistant created: ${chatId}`)
    
    // 测试简单对话
    const messages = [
      {
        role: 'user' as const,
        content: '你好，请介绍一下你的功能。'
      }
    ]
    
    const result = await ragflowChatService.chatCompletion(chatId, messages)
    console.log(`[TEST] Chat response: ${result.substring(0, 100)}...`)
    
    // 删除聊天助手
    await ragflowChatService.deleteChatAssistant(chatId)
    console.log(`[TEST] Chat assistant deleted: ${chatId}`)
    
    console.log('[TEST] Chat assistant lifecycle test passed')
    
  } catch (error) {
    console.error('[TEST] Chat assistant lifecycle test failed:', error)
    throw error
  }
}

// 在浏览器控制台中运行测试的便捷方法
if (typeof window !== 'undefined') {
  (window as any).outlineTest = {
    testStageGeneration,
    testAllStages,
    testChatAssistantLifecycle
  }
  
  console.log('[TEST] Outline test utilities loaded. Use window.outlineTest to run tests.')
}