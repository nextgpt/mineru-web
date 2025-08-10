# 标书生成系统部署检查清单

## ✅ 部署前检查

### 环境要求
- [ ] Python 3.8+ 已安装
- [ ] Node.js 16+ 已安装
- [ ] RAGFlow服务正常运行
- [ ] DeepSeek API密钥有效

### 配置文件检查
- [ ] `backend/tender-crew-ai/.env` 配置正确
  - [ ] DEEPSEEK_API_KEY 已设置
  - [ ] RAGFLOW_API_KEY 已设置
  - [ ] RAGFLOW_BASE_URL 已设置
- [ ] `frontend/src/config/index.ts` 配置正确
  - [ ] API_BASE_URL 指向正确的后端地址

### 依赖安装
- [ ] 后端依赖已安装：`pip install -r requirements.txt`
- [ ] 前端依赖已安装：`npm install`

## 🚀 部署步骤

### 1. 后端部署
```bash
cd backend/tender-crew-ai
python main.py
```

### 2. 前端部署
```bash
cd frontend
npm run build
npm run preview
```

### 3. 服务验证
- [ ] 后端健康检查通过：`curl http://localhost:8000/health`
- [ ] 前端页面正常访问：`http://localhost:3000`
- [ ] API文档可访问：`http://localhost:8000/docs`

## 🔍 功能测试

### 基础功能测试
- [ ] RAGFlow连接测试
```bash
cd backend/tender-crew-ai
python test_ragflow_specific.py
```

- [ ] 分步骤流程测试
```bash
cd backend/tender-crew-ai
python test_stepwise.py
```

- [ ] 完整流水线测试
```bash
cd backend/tender-crew-ai
python test_crew.py
```

### API端点测试
- [ ] `/api/stepwise-start` - 分析文档并生成大纲
- [ ] `/api/stepwise-content` - 用户确认大纲后生成内容
- [ ] `/api/full-pipeline` - 完整流水线
- [ ] `/api/analyze` - 仅分析文档
- [ ] `/api/outline` - 仅生成大纲
- [ ] `/api/content` - 仅生成内容

### 性能测试
- [ ] 单次请求响应时间 < 10分钟
- [ ] 并发请求处理正常
- [ ] 内存使用合理
- [ ] CPU使用合理

## 📊 监控设置

### 日志监控
- [ ] 后端日志级别设置为INFO
- [ ] 错误日志自动收集
- [ ] 性能指标记录

### 健康检查
- [ ] 定期健康检查脚本
- [ ] 服务异常自动重启
- [ ] 资源使用监控

## 🔒 安全检查

### API安全
- [ ] CORS配置正确
- [ ] API密钥安全存储
- [ ] 请求频率限制（如需要）
- [ ] 输入参数验证

### 数据安全
- [ ] 敏感数据加密存储
- [ ] 临时文件定期清理
- [ ] 用户数据隔离

## 🐛 故障处理

### 常见问题解决方案
- [ ] RAGFlow连接失败处理流程
- [ ] DeepSeek API限流处理
- [ ] 内存不足处理方案
- [ ] 服务重启流程

### 备份恢复
- [ ] 配置文件备份
- [ ] 数据库备份（如有）
- [ ] 日志文件备份

## 📈 性能优化

### 后端优化
- [ ] 数据库连接池配置
- [ ] 缓存策略实施
- [ ] 异步处理优化

### 前端优化
- [ ] 静态资源压缩
- [ ] CDN配置（如需要）
- [ ] 懒加载实现

## 📞 运维支持

### 联系信息
- [ ] 技术支持联系方式已确认
- [ ] 紧急联系人已设置
- [ ] 问题反馈渠道已建立

### 文档准备
- [ ] 部署文档已更新
- [ ] 用户手册已准备
- [ ] API文档已发布

## ✅ 部署完成确认

### 最终检查
- [ ] 所有测试用例通过
- [ ] 性能指标达标
- [ ] 安全检查通过
- [ ] 监控系统正常
- [ ] 文档完整

### 上线准备
- [ ] 用户培训完成
- [ ] 运维团队就位
- [ ] 应急预案准备
- [ ] 版本发布说明

---

**部署负责人**: ________________  
**部署时间**: ________________  
**版本号**: v2.2.0  
**签字确认**: ________________