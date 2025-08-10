# 文档特定检索修复说明

## 问题描述

之前的实现存在严重BUG：
- 所有招标文件生成的结果都一样
- 生成的答案与预览的标书毫无相关
- 没有根据具体的document_ids进行检索

## 根本原因

1. **错误的API使用**: 只使用了`dataset_ids`进行检索，没有指定`document_ids`
2. **缺少文档关联**: 没有将项目的documentId传递给检索API
3. **缓存键问题**: 缓存键没有包含文档ID信息，导致不同文档返回相同结果

## 修复方案

### 1. 更新RAGFLOW检索API

#### 修改前：
```typescript
const request: RAGFlowRetrievalRequest = {
  question,
  dataset_ids: [datasetId],
  similarity_threshold: config.ragflow.defaultSimilarityThreshold,
  top_k: 10
}
```

#### 修改后：
```typescript
const request: RAGFlowRetrievalRequest = {
  question,
  dataset_ids: [datasetId],
  document_ids: documentIds, // 添加文档ID参数
  similarity_threshold: config.ragflow.defaultSimilarityThreshold,
  top_k: 10
}
```

### 2. 添加文档特定检索方法

```typescript
/**
 * 根据特定文档ID进行内容检索
 */
async retrieveFromSpecificDocument(question: string, documentId: string): Promise<OperationResult<RAGFlowRetrievalResult>> {
  try {
    console.log(`[RAGFLOW] Retrieving from specific document: ${documentId}`)
    const result = await this.retrieveContent(FIXED_DATASET_ID, question, [documentId])
    return {
      status: OperationStatus.SUCCESS,
      message: '文档内容检索成功',
      data: result
    }
  } catch (error) {
    console.error(`[RAGFLOW] Document retrieval failed for ${documentId}:`, error)
    return {
      status: OperationStatus.ERROR,
      message: '文档内容检索失败',
      error: (error as Error).message
    }
  }
}
```

### 3. 更新缓存机制

#### 修改前：
```typescript
const cacheKey = `${datasetId}:${question}`
```

#### 修改后：
```typescript
const docIdKey = documentIds ? documentIds.join(',') : 'all'
const cacheKey = `${datasetId}:${docIdKey}:${question}`
```

### 4. 更新大纲生成逻辑

```typescript
let retrievalResult
if (project.documentId) {
  // 如果有文档ID，使用特定文档检索
  retrievalResult = await ragflowService.retrieveFromSpecificDocument(stage.prompt, project.documentId)
} else {
  // 否则使用固定数据集检索（向后兼容）
  retrievalResult = await ragflowService.retrieveFromFixedDataset(stage.prompt)
}
```

### 5. 更新类型定义

```typescript
export interface RAGFlowRetrievalRequest {
  question: string
  dataset_ids: string[]
  document_ids?: string[] // 添加可选的文档ID数组
  similarity_threshold: number
  top_k?: number
}
```

## 修复效果

### 修复前：
- ❌ 所有文档生成相同结果
- ❌ 结果与文档内容无关
- ❌ 无法区分不同招标文件

### 修复后：
- ✅ 每个文档生成特定结果
- ✅ 结果基于具体文档内容
- ✅ 准确反映招标文件特点

## 技术细节

### 1. 检索请求日志
```
[RAGFLOW] Retrieval request: {
  question: "请深入理解项目的技术/服务需求并总结成概况概要...",
  dataset_ids: ["98b0d204727b11f0bf8eeed892cd7f54"],
  document_ids: ["specific-document-id"],
  similarity_threshold: 0.2
}
```

### 2. 检索结果日志
```
[RAGFLOW] Retrieval result: {
  chunks_count: 5,
  total: 15
}
```

### 3. 项目验证
- 检查项目是否有documentId
- 如果没有documentId，记录警告但不阻止执行
- 向后兼容旧项目数据

## 测试验证

### 验证步骤：
1. 上传不同的招标文档
2. 对每个文档执行大纲生成
3. 检查生成结果是否与文档内容相关
4. 验证不同文档生成不同结果

### 预期结果：
- 每个招标文档生成独特的分析结果
- 生成内容准确反映文档特点
- 不同文档的结果明显不同

## 向后兼容性

- 保留原有的`retrieveFromFixedDataset`方法
- 对于没有documentId的旧项目，仍使用数据集级别检索
- 新项目自动使用文档级别检索

## 注意事项

1. **文档ID获取**: 确保上传流程正确保存documentId
2. **缓存清理**: 修复后可能需要清理旧的缓存数据
3. **错误处理**: 文档特定检索失败时的降级处理
4. **性能影响**: 文档级别检索可能比数据集级别检索稍慢

## 相关GitHub讨论

根据GitHub讨论，关键修复点是：
> "change the key from 'documents' to 'document_ids' in the data_json dictionary"

我们的实现正确使用了`document_ids`字段，符合RAGFLOW API规范。

---

这个修复解决了文档检索不准确的核心问题，确保每个招标文件都能生成与其内容相关的独特分析结果。