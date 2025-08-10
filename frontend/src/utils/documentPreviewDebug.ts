/**
 * 文档预览调试工具
 */

import DocumentPreviewService from './documentPreview'
import { config } from '@/config'

export const debugDocumentPreview = (projectId: string) => {
  console.log('=== Document Preview Debug ===')
  console.log('Project ID:', projectId)
  
  // 检查配置
  console.log('RAGFlow Config:', {
    baseURL: config.ragflow.baseURL,
    apiKey: config.ragflow.apiKey ? `${config.ragflow.apiKey.substring(0, 10)}...` : 'NOT SET'
  })
  
  // 提取真实文档ID
  const realDocumentId = projectId.startsWith('ragflow_') ? projectId.replace('ragflow_', '') : projectId
  console.log('Real Document ID:', realDocumentId)
  
  // 构建URL
  const url = DocumentPreviewService.getDownloadUrl(projectId, 'test.pdf')
  console.log('Generated URL:', url)
  
  // 检查本地存储中的项目
  try {
    const projects = JSON.parse(localStorage.getItem('tender_projects') || '[]')
    const project = projects.find((p: any) => p.id === projectId)
    console.log('Project from localStorage:', project)
  } catch (error) {
    console.error('Error reading localStorage:', error)
  }
  
  console.log('=== End Debug ===')
}

export default debugDocumentPreview