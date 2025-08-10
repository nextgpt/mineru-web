# CORS 跨域问题解决方案

## 问题分析

您遇到的问题确实是跨域问题：

1. **开发环境**: 前端运行在 `http://localhost:5173`
2. **RAGFlow 服务器**: 运行在 `http://192.168.30.220`
3. **浏览器安全策略**: 阻止了跨域请求

## 解决方案：Vite 代理配置

### 1. 修改 `frontend/vite.config.ts`

```typescript
export default defineConfig({
  plugins: [vue()],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url))
    }
  },
  server: {
    proxy: {
      '/api': {
        target: 'http://localhost:8000',
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/api/, '/api')
      },
      // 新增 RAGFlow 代理配置
      '/ragflow-api': {
        target: 'http://192.168.30.220',
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/ragflow-api/, '/api'),
        configure: (proxy, options) => {
          proxy.on('proxyReq', (proxyReq, req, res) => {
            // 自动添加认证头
            proxyReq.setHeader('Authorization', 'Bearer ragflow-FmYTZmNmYyMDNmYzExZjA4OGFjZGU3Nm')
          })
        }
      }
    }
  }
})
```

### 2. 修改文档预览服务

**文件**: `frontend/src/utils/documentPreview.ts`

```typescript
static getDownloadUrl(documentId: string, fileName: string): string {
  const realDocumentId = documentId.startsWith('ragflow_') ? documentId.replace('ragflow_', '') : documentId
  const datasetId = '98b0d204727b11f0bf8eeed892cd7f54'
  
  // 使用代理路径，避免跨域问题
  return `/ragflow-api/v1/datasets/${datasetId}/documents/${realDocumentId}`
}
```

### 3. 简化认证逻辑

由于代理已经自动添加认证头，前端代码不再需要手动处理认证：

```typescript
// 之前需要手动添加认证头
const headers = { 'Authorization': 'Bearer ...' }
const response = await fetch(url, { headers })

// 现在直接请求即可
const response = await fetch(url)
```

## 工作原理

1. **前端请求**: `/ragflow-api/v1/datasets/xxx/documents/yyy`
2. **Vite 代理**: 将请求转发到 `http://192.168.30.220/api/v1/datasets/xxx/documents/yyy`
3. **自动认证**: 代理自动添加 `Authorization: Bearer ...` 头
4. **返回结果**: RAGFlow 服务器返回文档内容

## 重启开发服务器

修改 `vite.config.ts` 后，需要重启开发服务器：

```bash
# 停止当前服务器 (Ctrl+C)
# 然后重新启动
npm run dev
# 或
yarn dev
```

## 验证方法

1. **检查网络请求**: 
   - 打开浏览器开发者工具
   - 查看 Network 标签
   - 应该看到请求 `/ragflow-api/v1/datasets/...` 而不是 `http://192.168.30.220/...`

2. **检查响应状态**:
   - 请求应该返回 200 状态码
   - 而不是 404 或 CORS 错误

3. **测试文档预览**:
   - PDF 文档应该能正常显示
   - Word/Excel 文档应该能正常解析

## 其他解决方案（备选）

### 方案二：RAGFlow 服务器配置 CORS

如果您有 RAGFlow 服务器的管理权限，可以配置 CORS 头：

```nginx
# Nginx 配置示例
location /api {
    add_header Access-Control-Allow-Origin "http://localhost:5173";
    add_header Access-Control-Allow-Methods "GET, POST, OPTIONS";
    add_header Access-Control-Allow-Headers "Authorization, Content-Type";
    add_header Access-Control-Allow-Credentials true;
    
    if ($request_method = 'OPTIONS') {
        return 204;
    }
    
    proxy_pass http://ragflow-backend;
}
```

### 方案三：后端代理

在您的后端服务 (`http://localhost:8000`) 中添加 RAGFlow 代理端点：

```python
# FastAPI 示例
@app.get("/api/ragflow/datasets/{dataset_id}/documents/{document_id}")
async def proxy_ragflow_document(dataset_id: str, document_id: str):
    import httpx
    
    url = f"http://192.168.30.220/api/v1/datasets/{dataset_id}/documents/{document_id}"
    headers = {"Authorization": "Bearer ragflow-FmYTZmNmYyMDNmYzExZjA4OGFjZGU3Nm"}
    
    async with httpx.AsyncClient() as client:
        response = await client.get(url, headers=headers)
        return Response(content=response.content, media_type=response.headers.get("content-type"))
```

## 推荐方案

**推荐使用方案一（Vite 代理）**，因为：

1. ✅ 配置简单，只需修改前端配置
2. ✅ 开发环境立即生效
3. ✅ 自动处理认证
4. ✅ 不需要修改服务器配置
5. ✅ 不影响生产环境部署

## 注意事项

1. **开发环境专用**: Vite 代理只在开发环境有效
2. **生产环境**: 需要配置 Nginx 或其他反向代理
3. **API Key 安全**: 在生产环境中应该通过环境变量配置
4. **网络连接**: 确保开发机器能访问 `192.168.30.220`

修改完成后，请重启开发服务器，然后再次测试文档预览功能。