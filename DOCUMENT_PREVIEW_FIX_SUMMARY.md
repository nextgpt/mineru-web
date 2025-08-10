# 文档预览功能修复总结

## 问题分析

从错误信息可以看出，预览失败的原因是：

1. **404 错误**: `Unexpected server response (404) while retrieving PDF`
2. **错误的 URL**: `http://localhost:5173/api/projects/ragflow_2246eb26728011f0bfeaed892cd7f54/document`

## 问题根源

1. **URL 构建错误**: 原来的实现试图通过后端 API 代理获取文档，但后端没有对应的端点
2. **认证方式错误**: RAGFlow API 需要 Bearer Token 认证，但之前的实现没有正确处理
3. **CORS 问题**: 前端直接调用 RAGFlow API 可能遇到跨域问题

## 修复方案

### 1. 修正 URL 构建逻辑

**文件**: `frontend/src/utils/documentPreview.ts`

```typescript
static getDownloadUrl(documentId: string, fileName: string): string {
  // 提取真实的文档ID（去掉 ragflow_ 前缀）
  const realDocumentId = documentId.startsWith('ragflow_') ? documentId.replace('ragflow_', '') : documentId
  
  // 构建正确的 RAGFlow API URL
  const baseUrl = config.ragflow.baseURL // http://192.168.30.220
  const datasetId = '98b0d204727b11f0bf8eeed892cd7f54' // 固定数据集ID
  
  return `${baseUrl}/api/v1/datasets/${datasetId}/documents/${realDocumentId}`
}
```

### 2. 添加认证支持

为所有文档请求添加 Bearer Token 认证：

```typescript
// 添加认证头
const headers: Record<string, string> = {}
if (documentUrl.includes('ragflow') || documentUrl.includes('192.168.30.220')) {
  headers['Authorization'] = `Bearer ${config.ragflow.apiKey}`
}

const response = await fetch(documentUrl, { headers })
```

### 3. PDF 预览特殊处理

由于 PDF.js 无法直接处理需要认证的 URL，创建了 blob URL 方案：

```typescript
static async getAuthenticatedBlobUrl(documentUrl: string): Promise<string | null> {
  try {
    const headers: Record<string, string> = {}
    if (documentUrl.includes('ragflow') || documentUrl.includes('192.168.30.220')) {
      headers['Authorization'] = `Bearer ${config.ragflow.apiKey}`
    }
    
    const response = await fetch(documentUrl, { headers })
    const blob = await response.blob()
    return URL.createObjectURL(blob)
  } catch (error) {
    console.error('Failed to get authenticated blob URL:', error)
    return null
  }
}
```

### 4. 组件级别的修改

**MultiFormatDocumentViewer.vue**:
- 为 PDF 预览添加了 `pdfBlobUrl` 状态
- 在 `autoStartPreview` 中添加了 PDF 预览的特殊处理
- 为 Office 文档预览添加了认证头
- 在组件清理时释放 blob URL 资源

**FilePreview.vue**:
- 简化了文档 URL 获取逻辑
- 添加了详细的调试日志
- 移除了不必要的 API 调用

### 5. 配置验证

确保 RAGFlow 配置正确：

```typescript
// frontend/src/config/index.ts
ragflow: {
  baseURL: 'http://192.168.30.220',
  apiKey: 'ragflow-FmYTZmNmYyMDNmYzExZjA4OGFjZGU3Nm',
  // ...
}
```

## 修复后的流程

1. **用户点击文档** → 跳转到 FilePreview 页面
2. **获取项目信息** → 从 localStorage 读取项目数据
3. **构建文档 URL** → 使用正确的 RAGFlow API 端点
4. **处理认证** → 为所有请求添加 Bearer Token
5. **特殊处理 PDF** → 创建认证的 blob URL 供 PDF.js 使用
6. **显示预览** → 根据文件类型显示相应的预览组件

## 支持的文件格式

- **PDF**: ✅ 通过 blob URL + PDF.js 预览
- **Word (DOC/DOCX)**: ✅ 通过 mammoth.js 本地解析
- **Excel (XLS/XLSX)**: ✅ 通过 xlsx 库本地解析
- **图片**: ✅ 直接显示（带认证）
- **文本**: ✅ 直接显示（带认证）

## 调试工具

创建了 `documentPreviewDebug.ts` 工具用于调试：

```typescript
import debugDocumentPreview from '@/utils/documentPreviewDebug'

// 在控制台调用
debugDocumentPreview('ragflow_2246eb26728011f0bfeaed892cd7f54')
```

## 注意事项

1. **CORS 配置**: 确保 RAGFlow 服务器允许前端域名的跨域请求
2. **API Key 安全**: 在生产环境中，API Key 应该通过环境变量配置
3. **错误处理**: 添加了完善的错误处理和用户友好的提示
4. **资源清理**: PDF blob URL 在组件卸载时会被正确释放

## 测试验证

修复后的预览功能应该能够：

1. 正确构建 RAGFlow API URL
2. 成功通过 Bearer Token 认证
3. 为不同文件类型提供相应的预览方式
4. 在出错时提供友好的错误提示

如果仍然遇到问题，可能需要检查：
- RAGFlow 服务器是否正常运行
- API Key 是否有效
- 网络连接是否正常
- CORS 配置是否正确