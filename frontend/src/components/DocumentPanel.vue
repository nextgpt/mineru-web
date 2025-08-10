<template>
  <div class="document-panel">
    <div v-if="loading" class="loading-container">
      <el-skeleton :rows="10" animated />
      <p class="loading-text">正在加载招标文档...</p>
    </div>
    <div v-else class="document-content">
      <!-- 文档信息 -->
      <div class="document-info">
        <div class="document-title">公开招标文件</div>
        <div class="info-grid">
          <div class="info-item">
            <span class="label">项目名称：</span>
            <span class="value">{{ projectInfo.name }}</span>
          </div>
          <div class="info-item">
            <span class="label">项目编号：</span>
            <span class="value">{{ projectInfo.id || '2024W1001（第二次）' }}</span>
          </div>
          <div class="info-item">
            <span class="label">招标代理机构：</span>
            <span class="value">{{ projectInfo.agency }}</span>
          </div>
          <div class="info-item" v-if="projectInfo.uploadTime">
            <span class="label">上传时间：</span>
            <span class="value">{{ projectInfo.uploadTime }}</span>
          </div>
        </div>
      </div>
      
      <!-- 文档内容 -->
      <div class="document-body">
        <div v-if="documentContent" class="document-text" v-html="documentContent"></div>
        <div v-else class="no-content">
          <el-empty description="暂无文档内容">
            <el-button type="primary" @click="$emit('refresh')">重新加载</el-button>
          </el-empty>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
interface Props {
  documentContent: string
  projectInfo: {
    name: string
    id: string
    agency: string
    uploadTime?: string
  }
  loading: boolean
}

defineProps<Props>()
defineEmits<{
  refresh: []
}>()
</script>

<style scoped>
.document-panel {
  height: 100%;
  display: flex;
  flex-direction: column;
  overflow: hidden;
  background: #ffffff;
}

.loading-container {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 40px 20px;
  background: #f8f9fa;
}

.loading-text {
  margin-top: 16px;
  color: #409eff;
  font-size: 14px;
  font-weight: 500;
}

.document-content {
  flex: 1;
  display: flex;
  flex-direction: column;
  overflow: hidden;
  background: #ffffff;
}

.document-info {
  flex-shrink: 0;
  padding: 24px;
  background: #f8f9fa;
  border-bottom: 1px solid #e4e7ed;
  position: relative;
}

.document-info::before {
  content: '';
  position: absolute;
  bottom: 0;
  left: 0;
  right: 0;
  height: 1px;
  background: linear-gradient(90deg, transparent 0%, rgba(255, 255, 255, 0.6) 50%, transparent 100%);
}

.document-title {
  font-size: 22px;
  font-weight: 700;
  color: #1a1a1a;
  margin-bottom: 16px;
  display: flex;
  align-items: center;
  gap: 8px;
}

.document-title::before {
  content: '';
  width: 4px;
  height: 20px;
  background: #409eff;
  border-radius: 2px;
}

.info-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(250px, 1fr));
  gap: 16px;
  margin-top: 16px;
}

.info-item {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 12px 16px;
  background: #ffffff;
  border-radius: 8px;
  border: 1px solid #e4e7ed;
  box-shadow: 0 2px 4px rgba(0, 0, 0, 0.1);
  transition: all 0.3s ease;
}

.info-item:hover {
  transform: translateY(-1px);
  box-shadow: 0 4px 8px rgba(0, 0, 0, 0.15);
  background: #ffffff;
}

.label {
  font-weight: 600;
  color: #409eff;
  font-size: 14px;
  min-width: 80px;
}

.value {
  color: #1a1a1a;
  font-size: 14px;
  font-weight: 500;
}

.document-body {
  flex: 1;
  overflow: auto;
  padding: 24px;
  background: #ffffff;
}

.document-text {
  line-height: 1.8;
  color: #1a1a1a;
  font-size: 14px;
  background: #ffffff;
  padding: 24px;
  border-radius: 12px;
  border: 1px solid #e4e7ed;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.1);
}

.document-text h1,
.document-text h2,
.document-text h3,
.document-text h4,
.document-text h5,
.document-text h6 {
  color: #409eff;
  font-weight: 700;
  margin-top: 24px;
  margin-bottom: 12px;
}

.document-text h1 {
  font-size: 24px;
  border-bottom: 2px solid #409eff;
  padding-bottom: 8px;
}

.document-text h2 {
  font-size: 20px;
  border-bottom: 1px solid #409eff;
  padding-bottom: 6px;
}

.document-text h3 {
  font-size: 18px;
}

.document-text p {
  margin-bottom: 12px;
  color: #1a1a1a;
}

.document-text ul,
.document-text ol {
  margin-bottom: 12px;
  padding-left: 24px;
}

.document-text li {
  margin-bottom: 4px;
  color: #1a1a1a;
}

.document-text strong {
  color: #409eff;
  font-weight: 600;
}

.document-text em {
  color: #409eff;
  font-style: italic;
}

.no-content {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  height: 100%;
  padding: 40px 20px;
  background: #f8f9fa;
}

.no-content .el-empty {
  background: #ffffff;
  padding: 40px;
  border-radius: 12px;
  border: 1px solid #e4e7ed;
  box-shadow: 0 4px 20px rgba(0, 0, 0, 0.1);
}

/* 滚动条样式 */
.document-body::-webkit-scrollbar {
  width: 8px;
}

.document-body::-webkit-scrollbar-track {
  background: rgba(228, 231, 237, 0.5);
  border-radius: 4px;
}

.document-body::-webkit-scrollbar-thumb {
  background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
  border-radius: 4px;
  border: 1px solid rgba(255, 255, 255, 0.3);
}

.document-body::-webkit-scrollbar-thumb:hover {
  background: linear-gradient(135deg, #5a6fd8 0%, #6a4190 100%);
}

/* 响应式设计 */
@media (max-width: 768px) {
  .document-info {
    padding: 20px;
  }
  
  .document-title {
    font-size: 20px;
  }
  
  .info-grid {
    grid-template-columns: 1fr;
    gap: 12px;
  }
  
  .info-item {
    padding: 10px 12px;
  }
  
  .document-body {
    padding: 20px;
  }
  
  .document-text {
    padding: 20px;
    font-size: 13px;
  }
  
  .document-text h1 {
    font-size: 20px;
  }
  
  .document-text h2 {
    font-size: 18px;
  }
  
  .document-text h3 {
    font-size: 16px;
  }
}

@media (max-width: 480px) {
  .document-info {
    padding: 16px;
  }
  
  .document-title {
    font-size: 18px;
  }
  
  .info-item {
    padding: 8px 10px;
  }
  
  .label {
    font-size: 13px;
    min-width: 70px;
  }
  
  .value {
    font-size: 13px;
  }
  
  .document-body {
    padding: 16px;
  }
  
  .document-text {
    padding: 16px;
    font-size: 12px;
  }
}
</style>