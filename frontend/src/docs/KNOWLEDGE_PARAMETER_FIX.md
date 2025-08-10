# "Parameter 'knowledge' is not used" 错误修复

## 问题描述
在执行大纲生成时，阶段1执行失败，错误信息为：
```
阶段1执行失败: 创建聊天助手失败: Parameter 'knowledge' is not used
```

## 问题分析
这个错误是由于 RAGFLOW 的聊天助手创建 API 对 prompt 模板中的变量有严格的验证规则：
1. 如果 prompt 中使用了 `{variable}` 格式的变量，必须在 `variables` 数组中声明
2. 如果声明了变量但在 prompt 中没有使用，会报错
3. 如果使用了变量但没有声明，也会报错

## 根本原因
之前的代码中，prompt 模板使用了 `{knowledge}` 变量，并在 `variables` 数组中声明了这个变量。但是在修复过程中，我们移除了 `{knowledge}` 变量的使用，但可能没有完全清理相关配置，或者存在缓存问题。

## 修复方案

### 1. 完全移除 knowledge 变量
确保在两个聊天助手创建函数中都移除了 `{knowledge}` 变量的使用和声明：

#### A. 文档专用聊天助手
```typescript
prompt: `你是一个专业的招标文件分析专家，专门分析"${documentName}"这个招标文档。
// ... 其他内容 ...
请基于文档内容回答用户的问题。`, // 移除 {knowledge}

show_quote: true // 移除 variables 配置
```

#### B. 通用聊天助手
```typescript
prompt: `你是一个专业的招标文件分析专家，擅长分析招标文档并生成技术方案大纲。
请根据提供的招标文档内容，按照用户的要求进行分析和生成。
请基于文档内容回答用户的问题。`, // 移除 {knowledge}

show_quote: true // 移除 variables 配置
```

### 2. 清理聊天助手缓存
为了避免旧配置的影响，在每次创建聊天助手时主动清理缓存：

```typescript
// 在获取聊天助手时清理缓存
if (this.chatCache.has(cacheKey)) {
  console.log(`[RAGFLOW-CHAT] Clearing cached chat assistant for document: ${documentName}`)
  this.chatCache.delete(cacheKey)
}

// 在大纲生成开始时清理所有缓存
ragflowChatService.clearChatCache()
```

### 3. 增强错误处理和调试
添加详细的调试日志来帮助诊断问题：

```typescript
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
    
    // ... 处理成功响应
  } catch (error) {
    // 提供更详细的错误信息
    if (error instanceof Error && error.message.includes('knowledge')) {
      throw new Error(`创建聊天助手失败: 配置参数错误 - ${error.message}`)
    }
    // ... 其他错误处理
  }
}
```

## 修复的关键点

### 1. 彻底移除 knowledge 变量
- ✅ 从 prompt 模板中移除 `{knowledge}` 占位符
- ✅ 从 `variables` 配置中移除 knowledge 变量声明
- ✅ 使用简单的文本提示让 RAGFLOW 自动处理知识检索

### 2. 主动清理缓存
- ✅ 在每次创建聊天助手前清理对应的缓存
- ✅ 在大纲生成开始时清理所有聊天助手缓存
- ✅ 避免旧配置对新请求的影响

### 3. 改进调试能力
- ✅ 记录完整的请求和响应数据
- ✅ 提供针对性的错误信息
- ✅ 区分不同类型的错误并给出相应提示

## 预期效果
修复后，系统应该能够：
1. ✅ 成功创建不包含 knowledge 变量的聊天助手
2. ✅ 避免 "Parameter 'knowledge' is not used" 错误
3. ✅ 正常执行所有五个大纲生成阶段
4. ✅ 返回基于文档内容的有意义分析结果

## 验证方法
1. 打开浏览器开发者工具
2. 选择一个招标文档项目
3. 开始大纲生成
4. 观察控制台日志，应该看到：
   ```
   [RAGFLOW-CHAT] Clearing cached chat assistant for document: xxx
   [RAGFLOW-CHAT] Creating chat assistant with request: {...}
   [RAGFLOW-CHAT] Create chat response: {"code": 0, "data": {...}}
   [RAGFLOW-CHAT] Chat assistant created successfully: xxx
   ```
5. 验证所有阶段都能成功执行并返回内容

## 注意事项
- 这个修复确保了 prompt 模板的简洁性，让 RAGFLOW 自动处理知识检索
- 缓存清理机制确保每次都使用最新的配置
- 详细的日志有助于快速定位和解决类似问题

---
这个修复解决了 RAGFLOW 聊天助手创建时的参数验证问题，确保大纲生成功能能够正常工作。