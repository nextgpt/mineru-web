# 文档预览功能 RAGFlow 集成总结

## 概述

根据用户需求，对文档预览功能进行了以下重要修改：

1. **移除下载功能** - 删除所有下载相关的按钮和功能
2. **默认预览模式** - 用户打开文档时自动进入预览模式
3. **集成 RAGFlow API** - 使用 RAGFlow 的文档下载 API 获取文件预览 URL

## 主要修改

### 1. 创建 DocumentPreviewService 工具类

**文件**: `frontend/src/utils/documentPreview.ts`

**功能**:
- 基于 RAGFlow API 的文档预览服务
- 提供文档下载 URL 生成
- 文档类型检测和分类
- 文件格式支持检查
- 预览配置建议

**核心方法**:
```typescript
// 获取文档下载URL（用于预览）
static getDownloadUrl(documentId: string, fileName: string): string

// 获取文档预览信息
static async getDocumentPreviewInfo(documentId: string): Promise<DocumentPreviewInfo | null>

// 检查文件类型是否支持预览
static isSupportedFileType(fileName: string): boolean

// 获取文件类型分类
static getFileTypeCategory(fileName: string): 'pdf' | 'office' | 'image' | 'text' | 'unknown'
```

### 2. 修改 MultiFormatDocumentViewer 组件

**文件**: `frontend/src/components/MultiFormatDocumentViewer.vue`

**主要变更**:

#### 移除下载功能
- 删除 `downloadUrl` 属性
- 移除 `Download` 图标导入
- 删除 `downloadDocument` 方法
- 移除所有下载按钮

#### 默认预览模式
- PDF 文档：直接显示 PdfViewer 组件
- 图片文件：直接显示图片预览
- Office 文档：自动开始预览加载
- 文本文件：自动加载内容

#### 自动预览逻辑
```typescript
// 自动开始预览
const autoStartPreview = () => {
  if (isTextDocument.value) {
    loadTextContent()
  } else if (isOfficeDocument.value && props.documentUrl) {
    // Office 文档自动开始预览
    loadOfficePreview()
  }
}

// 组件挂载时自动开始预览
onMounted(() => {
  autoStartPreview()
})

// 监听文档URL变化，自动开始预览
watch(() => props.documentUrl, () => {
  if (props.documentUrl) {
    autoStartPreview()
  }
}, { immediate: true })
```

### 3. 更新 FilePreview.vue 页面

**文件**: `frontend/src/views/FilePreview.vue`

**主要变更**:

#### 集成 RAGFlow API
```typescript
// 使用 RAGFlow API 获取文件预览URL
const previewInfo = await DocumentPreviewService.getDocumentPreviewInfo(currentProject.value.id)

if (previewInfo) {
  fileUrl.value = previewInfo.url
  // 缓存预览内容...
} else {
  // 备用方法
  fileUrl.value = DocumentPreviewService.getDownloadUrl(currentProject.value.id, currentProject.value.fileName || '')
}
```

#### 移除下载相关调用
- 删除 `download-url` 属性传递
- 移除 `@download` 事件监听
- 删除 `handleDocumentDownload` 方法

## RAGFlow API 集成详情

### API 端点使用

基于 RAGFlow API 文档，使用以下端点获取文档：

```
GET /api/v1/datasets/{dataset_id}/documents/{document_id}
```

### URL 构建逻辑

```typescript
static getDownloadUrl(documentId: string, fileName: string): string {
  const baseUrl = config.ragflow.baseURL
  const datasetId = ragflowService.getFixedDatasetId()
  const apiKey = config.ragflow.apiKey
  
  // 构建带认证的下载URL
  return `${baseUrl}/api/v1/datasets/${datasetId}/documents/${documentId}?Authorization=Bearer ${apiKey}`
}
```

### 文档状态映射

```typescript
static mapDocumentStatus(runStatus: string): 'ready' | 'processing' | 'error' {
  switch (runStatus) {
    case '1':
    case 'DONE':
      return 'ready'
    case '0':
    case 'RUNNING':
      return 'processing'
    case '-1':
    case 'FAIL':
      return 'error'
    default:
      return 'processing'
  }
}
```

## 支持的文件格式

### 完全支持预览
- **PDF**: 使用 PdfViewer 组件，支持页面导航、缩放等功能
- **Word 文档**: DOC/DOCX，使用 mammoth.js 本地解析
- **Excel 文档**: XLS/XLSX，使用 xlsx 库，支持多工作表切换
- **图片文件**: JPG, JPEG, PNG, GIF, BMP, WebP, SVG
- **文本文件**: TXT, MD, HTML, XML, JSON

### 部分支持
- **PowerPoint**: PPT/PPTX，显示占位符提示

## 用户体验改进

### 1. 自动预览
- 用户打开文档页面时，系统自动开始预览
- 无需手动点击"预览"按钮
- 根据文件类型智能选择预览方式

### 2. 简化界面
- 移除下载按钮，界面更简洁
- 专注于预览功能
- 减少用户操作步骤

### 3. 智能加载
- 文本文件和图片：立即加载
- PDF 文档：直接显示预览器
- Office 文档：自动开始解析和预览

## 缓存机制

### 预览内容缓存
```typescript
// 缓存预览内容
const cacheData = {
  fileUrl: fileUrl.value,
  previewInfo
}
contentCache.value.set(cacheKey, JSON.stringify(cacheData))
```

### 缓存策略
- 基于项目 ID 的缓存键
- 会话级别缓存
- 避免重复 API 调用

## 错误处理

### 多层级错误处理
1. **主要方法**: 使用 RAGFlow API 获取预览信息
2. **备用方法**: 直接构建下载 URL
3. **错误提示**: 友好的用户提示信息

### 错误场景处理
- 网络连接失败
- API 认证错误
- 文档不存在
- 文件格式不支持

## 性能优化

### 1. 懒加载
- Office 文档按需解析
- 大文件分步加载

### 2. 预加载
```typescript
// 预加载文档（用于提升预览体验）
static async preloadDocument(documentUrl: string): Promise<boolean> {
  try {
    const response = await fetch(documentUrl, { method: 'HEAD' })
    return response.ok
  } catch (error) {
    console.warn('Failed to preload document:', error)
    return false
  }
}
```

### 3. 智能配置
```typescript
// 获取文档预览的建议配置
static getPreviewConfig(fileName: string): {
  autoLoad: boolean
  showToolbar: boolean
  enableSearch: boolean
  enableAnnotation: boolean
}
```

## 兼容性说明

### 浏览器兼容性
- 现代浏览器完全支持
- 移动端浏览器基本支持
- IE 浏览器不支持（符合项目要求）

### API 兼容性
- 完全基于 RAGFlow API v1
- 使用固定数据集 ID
- 支持 Bearer Token 认证

## 部署注意事项

### 1. 环境配置
确保 RAGFlow 配置正确：
```typescript
// config/index.ts
ragflow: {
  baseURL: process.env.VITE_RAGFLOW_BASE_URL,
  apiKey: process.env.VITE_RAGFLOW_API_KEY,
  // ...
}
```

### 2. CORS 配置
RAGFlow 服务需要配置 CORS 以支持前端直接访问文档下载接口。

### 3. 认证配置
确保 API Key 有足够的权限访问文档下载接口。

## 总结

本次修改成功实现了用户的需求：

✅ **移除下载功能** - 所有下载按钮和相关功能已删除  
✅ **默认预览模式** - 文档打开时自动进入预览状态  
✅ **RAGFlow 集成** - 使用 RAGFlow API 获取文档预览 URL  
✅ **用户体验优化** - 简化操作流程，提升预览体验  
✅ **错误处理完善** - 多层级错误处理和友好提示  
✅ **性能优化** - 缓存机制和智能加载策略  

文档预览功能现在完全基于 RAGFlow API，为用户提供了更流畅、更直观的文档预览体验。