/**
 * 文档预览服务
 * 基于后端 API 实现文档预览功能
 */

import { config } from '@/config'
import axios from 'axios'

export interface DocumentPreviewInfo {
  id: string
  name: string
  url: string
  type: string
  size?: number
  status: 'ready' | 'processing' | 'error'
}

export class DocumentPreviewService {
  /**
   * 获取文档下载URL（用于预览）
   * 通过 Vite 代理访问 RAGFlow API
   */
  static getDownloadUrl(documentId: string, fileName: string): string {
    // 如果是 RAGFlow 项目ID（以 ragflow_ 开头），提取真实的文档ID
    const realDocumentId = documentId.startsWith('ragflow_') ? documentId.replace('ragflow_', '') : documentId
    
    // 固定数据集ID
    const datasetId = '98b0d204727b11f0bf8eeed892cd7f54'
    
    // 使用 Vite 代理路径，避免跨域问题
    return `/ragflow-api/v1/datasets/${datasetId}/documents/${realDocumentId}`
  }

  /**
   * 获取文档预览信息
   */
  static async getDocumentPreviewInfo(documentId: string): Promise<DocumentPreviewInfo | null> {
    try {
      // 从本地存储获取项目信息
      const projects = JSON.parse(localStorage.getItem('tender_projects') || '[]')
      const project = projects.find((p: any) => p.id === documentId)
      
      if (project) {
        return {
          id: project.id,
          name: project.fileName || project.name,
          url: this.getDownloadUrl(documentId, project.fileName || project.name),
          type: this.getFileExtension(project.fileName || project.name),
          size: project.fileSize,
          status: this.mapProjectStatus(project.status)
        }
      }
      
      return null
    } catch (error) {
      console.error('Error getting document preview info:', error)
      return null
    }
  }

  /**
   * 获取文件扩展名
   */
  static getFileExtension(fileName: string): string {
    const parts = fileName.split('.')
    return parts.length > 1 ? parts[parts.length - 1].toLowerCase() : ''
  }

  /**
   * 映射项目状态
   */
  static mapProjectStatus(status: string): 'ready' | 'processing' | 'error' {
    switch (status) {
      case 'completed':
      case 'ready':
        return 'ready'
      case 'processing':
      case 'uploading':
      case 'parsing':
        return 'processing'
      case 'error':
      case 'failed':
        return 'error'
      default:
        return 'ready'
    }
  }

  /**
   * 检查文件类型是否支持预览
   */
  static isSupportedFileType(fileName: string): boolean {
    const extension = this.getFileExtension(fileName).toLowerCase()
    const supportedTypes = [
      // PDF
      'pdf',
      // Office 文档
      'doc', 'docx', 'xls', 'xlsx', 'ppt', 'pptx',
      // 图片
      'jpg', 'jpeg', 'png', 'gif', 'bmp', 'webp', 'svg',
      // 文本
      'txt', 'md', 'html', 'xml', 'json'
    ]
    
    return supportedTypes.includes(extension)
  }

  /**
   * 获取文件类型分类
   */
  static getFileTypeCategory(fileName: string): 'pdf' | 'office' | 'image' | 'text' | 'unknown' {
    const extension = this.getFileExtension(fileName).toLowerCase()
    
    if (extension === 'pdf') return 'pdf'
    
    if (['doc', 'docx', 'xls', 'xlsx', 'ppt', 'pptx'].includes(extension)) {
      return 'office'
    }
    
    if (['jpg', 'jpeg', 'png', 'gif', 'bmp', 'webp', 'svg'].includes(extension)) {
      return 'image'
    }
    
    if (['txt', 'md', 'html', 'xml', 'json'].includes(extension)) {
      return 'text'
    }
    
    return 'unknown'
  }

  /**
   * 格式化文件大小
   */
  static formatFileSize(size: number): string {
    if (size < 1024) return `${size} B`
    if (size < 1024 * 1024) return `${(size / 1024).toFixed(1)} KB`
    if (size < 1024 * 1024 * 1024) return `${(size / (1024 * 1024)).toFixed(1)} MB`
    return `${(size / (1024 * 1024 * 1024)).toFixed(1)} GB`
  }

  /**
   * 检查URL是否有效
   */
  static isValidUrl(url: string): boolean {
    if (!url) return false
    try {
      const urlObj = new URL(url)
      return urlObj.protocol === 'http:' || urlObj.protocol === 'https:'
    } catch {
      return false
    }
  }

  /**
   * 获取文档的MIME类型
   */
  static getMimeType(fileName: string): string {
    const extension = this.getFileExtension(fileName).toLowerCase()
    
    const mimeTypes: Record<string, string> = {
      // PDF
      'pdf': 'application/pdf',
      
      // Office 文档
      'doc': 'application/msword',
      'docx': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      'xls': 'application/vnd.ms-excel',
      'xlsx': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'ppt': 'application/vnd.ms-powerpoint',
      'pptx': 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
      
      // 图片
      'jpg': 'image/jpeg',
      'jpeg': 'image/jpeg',
      'png': 'image/png',
      'gif': 'image/gif',
      'bmp': 'image/bmp',
      'webp': 'image/webp',
      'svg': 'image/svg+xml',
      
      // 文本
      'txt': 'text/plain',
      'md': 'text/markdown',
      'html': 'text/html',
      'xml': 'application/xml',
      'json': 'application/json'
    }
    
    return mimeTypes[extension] || 'application/octet-stream'
  }

  /**
   * 预加载文档（用于提升预览体验）
   */
  static async preloadDocument(documentUrl: string): Promise<boolean> {
    try {
      const response = await fetch(documentUrl, { method: 'HEAD' })
      return response.ok
    } catch (error) {
      console.warn('Failed to preload document:', error)
      return false
    }
  }

  /**
   * 获取文档 Blob URL（用于 PDF 预览）
   * 通过代理访问，无需手动添加认证头
   */
  static async getAuthenticatedBlobUrl(documentUrl: string): Promise<string | null> {
    try {
      const response = await fetch(documentUrl)
      if (!response.ok) {
        throw new Error(`HTTP ${response.status}: ${response.statusText}`)
      }
      
      const blob = await response.blob()
      return URL.createObjectURL(blob)
    } catch (error) {
      console.error('Failed to get blob URL:', error)
      return null
    }
  }

  /**
   * 获取文档缩略图（如果支持）
   */
  static getThumbnailUrl(documentId: string, fileName: string): string | null {
    const fileType = this.getFileTypeCategory(fileName)
    
    // 目前只有图片类型支持缩略图
    if (fileType === 'image') {
      return this.getDownloadUrl(documentId, fileName)
    }
    
    return null
  }

  /**
   * 检查文档是否可以在线编辑
   */
  static isEditable(fileName: string): boolean {
    const extension = this.getFileExtension(fileName).toLowerCase()
    const editableTypes = ['txt', 'md', 'html', 'xml', 'json']
    
    return editableTypes.includes(extension)
  }

  /**
   * 获取文档预览的建议配置
   */
  static getPreviewConfig(fileName: string): {
    autoLoad: boolean
    showToolbar: boolean
    enableSearch: boolean
    enableAnnotation: boolean
  } {
    const fileType = this.getFileTypeCategory(fileName)
    
    switch (fileType) {
      case 'pdf':
        return {
          autoLoad: true,
          showToolbar: true,
          enableSearch: true,
          enableAnnotation: true
        }
      
      case 'office':
        return {
          autoLoad: false, // Office 文档需要用户主动加载
          showToolbar: true,
          enableSearch: false,
          enableAnnotation: false
        }
      
      case 'image':
        return {
          autoLoad: true,
          showToolbar: false,
          enableSearch: false,
          enableAnnotation: true
        }
      
      case 'text':
        return {
          autoLoad: true,
          showToolbar: false,
          enableSearch: true,
          enableAnnotation: false
        }
      
      default:
        return {
          autoLoad: false,
          showToolbar: false,
          enableSearch: false,
          enableAnnotation: false
        }
    }
  }
}

export default DocumentPreviewService