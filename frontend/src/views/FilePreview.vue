<template>
  <div class="file-preview-wrapper">
    <!-- 左侧：多格式文档预览 -->
    <div class="preview-left-panel">
      <div class="left-panel-header">
        <div class="panel-title">
          <el-icon class="title-icon"><Document /></el-icon>
          <span>文档预览</span>
        </div>
        <div class="panel-actions">
          <el-button size="small" type="text" @click="refreshDocument">
            <el-icon><Refresh /></el-icon>
          </el-button>
        </div>
      </div>
      <div class="left-panel-content">
        <MultiFormatDocumentViewer 
          :document-url="fileUrl"
          :document-name="currentProject?.fileName"
          :file-type="getFileExtension(currentProject?.fileName)"
          :file-size="currentProject?.fileSize"
          :loading="loading"
          @refresh="loadFilePreview"
          @load="handleDocumentLoad"
          @error="handleDocumentError"
        />
      </div>
    </div>

    <!-- 中间分隔线 -->
    <div class="panel-divider"></div>

    <!-- 右侧：处理状态和操作 -->
    <div class="preview-right-panel">
      <div class="right-panel-header">
        <div class="panel-title">
          <el-icon class="title-icon"><MagicStick /></el-icon>
          <span>智能处理状态</span>
        </div>
      </div>
      
      <div class="right-panel-content">
        <!-- 项目信息卡片 -->
        <div class="project-info-card" v-if="currentProject">
          <div class="card-header">
            <h3>项目信息</h3>
          </div>
          <div class="card-content">
            <div class="info-item">
              <span class="label">项目名称：</span>
              <span class="value">{{ currentProject.name }}</span>
            </div>
            <div class="info-item">
              <span class="label">文件名称：</span>
              <span class="value">{{ currentProject.fileName }}</span>
            </div>
            <div class="info-item">
              <span class="label">文件大小：</span>
              <span class="value">{{ formatFileSize(currentProject.fileSize || 0) }}</span>
            </div>
            <div class="info-item">
              <span class="label">上传时间：</span>
              <span class="value">{{ formatDate(currentProject.uploadTime) }}</span>
            </div>
            <div class="info-item">
              <span class="label">处理状态：</span>
              <el-tag :type="getStatusType(currentProject.status)">
                {{ getStatusText(currentProject.status) }}
              </el-tag>
            </div>
          </div>
        </div>

        <!-- 处理进度 -->
        <div class="processing-progress" v-if="isProcessing">
          <div class="card-header">
            <h3>处理进度</h3>
          </div>
          <div class="card-content">
            <el-progress 
              :percentage="processingProgress" 
              :status="processingStatus"
              :stroke-width="8"
            />
            <p class="progress-text">{{ processingMessage }}</p>
          </div>
        </div>

        <!-- 快速操作 -->
        <div class="quick-actions-card">
          <div class="card-header">
            <h3>快速操作</h3>
          </div>
          <div class="card-content">
            <div class="action-buttons">
              <el-button 
                type="primary" 
                size="large"
                @click="startTenderGeneration"
                :loading="generationLoading"
                :disabled="!currentProject"
                class="action-btn"
              >
                <el-icon class="mr-2"><MagicStick /></el-icon>
                开始生成标书
              </el-button>
              
              <el-button 
                size="large"
                @click="analyzeDocument"
                :loading="analysisLoading"
                :disabled="!currentProject"
                class="action-btn"
              >
                <el-icon class="mr-2"><Search /></el-icon>
                智能分析文档
              </el-button>
              
              <el-button 
                size="large"
                @click="extractKeyInfo"
                :loading="extractionLoading"
                :disabled="!currentProject"
                class="action-btn"
              >
                <el-icon class="mr-2"><DocumentCopy /></el-icon>
                提取关键信息
              </el-button>
            </div>
          </div>
        </div>

        <!-- 分析结果 -->
        <div class="analysis-results" v-if="analysisResults">
          <div class="card-header">
            <h3>分析结果</h3>
          </div>
          <div class="card-content">
            <div class="result-item" v-for="(result, index) in analysisResults" :key="index">
              <div class="result-title">{{ result.title }}</div>
              <div class="result-content">{{ result.content }}</div>
            </div>
          </div>
        </div>

        <!-- 文档转换 -->
        <div class="converter-card" v-if="currentProject">
          <div class="card-header">
            <h3>文档转换</h3>
          </div>
          <div class="card-content">
            <DocumentConverter
              :source-file-name="currentProject.fileName"
              :source-format="getFileExtension(currentProject.fileName)"
              :source-url="fileUrl"
              @converted="handleConversionResult"
              @download="handleConversionDownload"
              @preview="handleConversionPreview"
            />
          </div>
        </div>

        <!-- 历史记录 -->
        <div class="history-card" v-if="processingHistory.length > 0">
          <div class="card-header">
            <h3>处理历史</h3>
          </div>
          <div class="card-content">
            <el-timeline>
              <el-timeline-item
                v-for="(item, index) in processingHistory"
                :key="index"
                :timestamp="item.timestamp"
                :type="item.type"
              >
                <div class="history-item">
                  <div class="history-title">{{ item.title }}</div>
                  <div class="history-description">{{ item.description }}</div>
                </div>
              </el-timeline-item>
            </el-timeline>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, onMounted, watch } from 'vue'
import { useRoute } from 'vue-router'
import { ElMessage } from 'element-plus'
import { 
  Document, 
  MagicStick, 
  Refresh, 
  Search, 
  DocumentCopy
} from '@element-plus/icons-vue'
import { useProjectStore } from '@/store/project'
import DocumentPreviewService from '@/utils/documentPreview'
import type { TenderProject } from '@/types/tender'
import MultiFormatDocumentViewer from '@/components/MultiFormatDocumentViewer.vue'
import DocumentConverter from '@/components/DocumentConverter.vue'

// 路由和状态管理
const route = useRoute()
const projectStore = useProjectStore()

// 当前项目和状态
const currentProject = ref<TenderProject | null>(null)
const loading = ref(false)

// 各种加载状态
const generationLoading = ref(false)
const analysisLoading = ref(false)
const extractionLoading = ref(false)

// 处理进度相关
const isProcessing = ref(false)
const processingProgress = ref(0)
const processingStatus = ref<'success' | 'exception' | 'warning' | ''>('')
const processingMessage = ref('')

// 分析结果
const analysisResults = ref<Array<{title: string, content: string}>>([])

// 处理历史
const processingHistory = ref<Array<{
  timestamp: string
  type: 'primary' | 'success' | 'warning' | 'danger' | 'info'
  title: string
  description: string
}>>([])

// 内容缓存
const contentCache = ref<Map<string, string>>(new Map())


// 文件预览相关
const fileUrl = ref('')

// 工具方法
const getFileExtension = (fileName?: string) => {
  if (!fileName) return ''
  const parts = fileName.split('.')
  return parts.length > 1 ? parts[parts.length - 1].toLowerCase() : ''
}

const formatFileSize = (size: number) => {
  if (size < 1024) return `${size} B`
  if (size < 1024 * 1024) return `${(size / 1024).toFixed(1)} KB`
  if (size < 1024 * 1024 * 1024) return `${(size / (1024 * 1024)).toFixed(1)} MB`
  return `${(size / (1024 * 1024 * 1024)).toFixed(1)} GB`
}

const formatDate = (date?: string | Date) => {
  if (!date) return '未知'
  const d = new Date(date)
  return d.toLocaleString('zh-CN')
}

const getStatusType = (status?: string) => {
  switch (status) {
    case 'completed': return 'success'
    case 'processing': return 'warning'
    case 'error': return 'danger'
    default: return 'info'
  }
}

const getStatusText = (status?: string) => {
  switch (status) {
    case 'completed': return '已完成'
    case 'processing': return '处理中'
    case 'error': return '处理失败'
    case 'pending': return '等待处理'
    default: return '未开始'
  }
}

// 加载项目数据
const loadProject = async () => {
  const projectId = route.params.id as string
  if (!projectId) {
    ElMessage.error('无效的项目ID')
    return
  }

  loading.value = true
  try {
    // 从项目store中获取项目数据
    await projectStore.loadProjects()
    const project = projectStore.projects.find(p => p.id === projectId)
    
    if (!project) {
      ElMessage.error('项目不存在')
      return
    }

    currentProject.value = project
    projectStore.selectProject(project)

    // 加载文件预览内容
    await loadFilePreview()
    
    // 加载处理历史
    loadProcessingHistory()

  } catch (error) {
    console.error('Failed to load project:', error)
    ElMessage.error('加载项目失败')
  } finally {
    loading.value = false
  }
}

// 加载文件预览内容
const loadFilePreview = async () => {
  if (!currentProject.value) return

  try {
    console.log('[FilePreview] Loading preview for project:', currentProject.value.id)
    
    // 检查缓存
    const cacheKey = `preview_${currentProject.value.id}`
    if (contentCache.value.has(cacheKey)) {
      const cachedData = JSON.parse(contentCache.value.get(cacheKey)!)
      fileUrl.value = cachedData.fileUrl || ''
      console.log('[FilePreview] Using cached URL:', fileUrl.value)
      return
    }

    // 直接构建文档预览URL
    fileUrl.value = DocumentPreviewService.getDownloadUrl(
      currentProject.value.id, 
      currentProject.value.fileName || ''
    )
    
    console.log('[FilePreview] Generated preview URL:', fileUrl.value)
    
    // 缓存预览内容
    const cacheData = {
      fileUrl: fileUrl.value,
      projectInfo: {
        id: currentProject.value.id,
        name: currentProject.value.fileName,
        type: getFileExtension(currentProject.value.fileName),
        status: currentProject.value.status
      }
    }
    contentCache.value.set(cacheKey, JSON.stringify(cacheData))

  } catch (error) {
    console.error('Failed to load file preview:', error)
    ElMessage.error('加载文件预览失败')
    
    // 尝试备用方法
    if (currentProject.value) {
      fileUrl.value = DocumentPreviewService.getDownloadUrl(currentProject.value.id, currentProject.value.fileName || '')
      console.log('[FilePreview] Fallback URL:', fileUrl.value)
    }
  }
}

// 刷新文档
const refreshDocument = () => {
  ElMessage.info('正在刷新文档...')
  loadFilePreview()
}



// 处理文档加载成功
const handleDocumentLoad = () => {
  ElMessage.success('文档预览加载成功')
}

// 处理文档加载错误
const handleDocumentError = (error: string) => {
  ElMessage.error('文档预览失败：' + error)
}

// 开始标书生成
const startTenderGeneration = async () => {
  if (!currentProject.value) return
  
  generationLoading.value = true
  isProcessing.value = true
  processingProgress.value = 0
  processingStatus.value = ''
  processingMessage.value = '正在初始化标书生成...'
  
  try {
    // 模拟生成过程
    const steps = [
      { progress: 20, message: '正在分析招标文档...' },
      { progress: 40, message: '正在生成标书大纲...' },
      { progress: 60, message: '正在生成标书内容...' },
      { progress: 80, message: '正在优化标书格式...' },
      { progress: 100, message: '标书生成完成！' }
    ]
    
    for (const step of steps) {
      await new Promise(resolve => setTimeout(resolve, 1000))
      processingProgress.value = step.progress
      processingMessage.value = step.message
    }
    
    processingStatus.value = 'success'
    
    // 添加到历史记录
    addToHistory('success', '标书生成完成', '成功生成完整的投标文件')
    
    ElMessage.success('标书生成完成！')
    
  } catch (error) {
    processingStatus.value = 'exception'
    processingMessage.value = '生成失败，请重试'
    addToHistory('danger', '标书生成失败', (error as Error).message)
    ElMessage.error('标书生成失败：' + (error as Error).message)
  } finally {
    generationLoading.value = false
    setTimeout(() => {
      isProcessing.value = false
    }, 2000)
  }
}

// 分析文档
const analyzeDocument = async () => {
  if (!currentProject.value) return
  
  analysisLoading.value = true
  
  try {
    // 模拟分析过程
    await new Promise(resolve => setTimeout(resolve, 2000))
    
    // 模拟分析结果
    analysisResults.value = [
      {
        title: '文档类型',
        content: '招标公告及投标邀请书'
      },
      {
        title: '项目概况',
        content: '某单位信息化系统建设项目，预算约500万元，工期6个月'
      },
      {
        title: '关键要求',
        content: '需要具备软件开发资质，有类似项目经验，提供3年质保服务'
      },
      {
        title: '评分标准',
        content: '技术方案40分，商务报价30分，企业资质20分，项目经验10分'
      }
    ]
    
    addToHistory('info', '文档分析完成', '成功提取文档关键信息')
    ElMessage.success('文档分析完成！')
    
  } catch (error) {
    addToHistory('danger', '文档分析失败', (error as Error).message)
    ElMessage.error('文档分析失败：' + (error as Error).message)
  } finally {
    analysisLoading.value = false
  }
}

// 提取关键信息
const extractKeyInfo = async () => {
  if (!currentProject.value) return
  
  extractionLoading.value = true
  
  try {
    // 模拟提取过程
    await new Promise(resolve => setTimeout(resolve, 1500))
    
    addToHistory('success', '关键信息提取完成', '成功提取项目要求、技术规格等关键信息')
    ElMessage.success('关键信息提取完成！')
    
  } catch (error) {
    addToHistory('danger', '信息提取失败', (error as Error).message)
    ElMessage.error('信息提取失败：' + (error as Error).message)
  } finally {
    extractionLoading.value = false
  }
}

// 加载处理历史
const loadProcessingHistory = () => {
  // 模拟历史记录
  processingHistory.value = [
    {
      timestamp: new Date(Date.now() - 3600000).toLocaleString(),
      type: 'success',
      title: '文档上传成功',
      description: '招标文件已成功上传并解析'
    },
    {
      timestamp: new Date(Date.now() - 1800000).toLocaleString(),
      type: 'info',
      title: '文档预处理',
      description: '正在对文档进行格式化和内容提取'
    }
  ]
}

// 添加到历史记录
const addToHistory = (
  type: 'primary' | 'success' | 'warning' | 'danger' | 'info',
  title: string,
  description: string
) => {
  processingHistory.value.unshift({
    timestamp: new Date().toLocaleString(),
    type,
    title,
    description
  })
}

// 处理转换结果
const handleConversionResult = (result: any) => {
  if (result.success) {
    addToHistory('success', '文档转换完成', result.message)
  } else {
    addToHistory('danger', '文档转换失败', result.message)
  }
}

// 处理转换下载
const handleConversionDownload = (url: string) => {
  console.log('Download URL:', url)
  addToHistory('info', '下载转换文件', `开始下载转换后的文件`)
}

// 处理转换预览
const handleConversionPreview = (url: string) => {
  console.log('Preview URL:', url)
  addToHistory('info', '预览转换结果', `打开转换后的文件预览`)
}



// 生命周期
onMounted(() => {
  loadProject()
})

// 监听路由变化
watch(() => route.params.id, () => {
  if (route.params.id) {
    loadProject()
  }
})
</script>

<style scoped>
.file-preview-wrapper {
  min-height: 100vh;
  height: auto;
  display: flex;
  flex-direction: row;
  position: relative;
  padding: 0;
  background: #f5f7fa;
}

/* 左侧面板 */
.preview-left-panel {
  width: 50%;
  background: #ffffff;
  border-radius: 12px 0 0 12px;
  border-right: 1px solid #e4e7ed;
  display: flex;
  flex-direction: column;
  min-height: 0;
  position: relative;
}

.left-panel-header {
  flex-shrink: 0;
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 24px 32px;
  background: #ffffff;
  border-bottom: 1px solid #e4e7ed;
  box-shadow: 0 2px 4px rgba(0, 0, 0, 0.05);
  position: relative;
}

.left-panel-header::before {
  content: '';
  position: absolute;
  top: 0;
  left: 0;
  right: 0;
  height: 1px;
  background: linear-gradient(90deg, transparent 0%, rgba(255, 255, 255, 0.6) 50%, transparent 100%);
}

.panel-title {
  margin: 0;
  display: flex;
  align-items: center;
  gap: 12px;
  color: #1a1a1a;
  font-size: 20px;
  font-weight: 700;
}

.title-icon {
  color: #409eff;
  font-size: 24px;
}

.panel-actions {
  display: flex;
  gap: 8px;
}

.left-panel-content {
  flex: 1;
  min-height: 0;
  overflow: hidden;
  position: relative;
}

.loading-container {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  height: 100%;
  color: #909399;
}

.loading-container .el-icon {
  font-size: 32px;
  margin-bottom: 12px;
}

.document-preview {
  height: 100%;
  overflow: auto;
}

.pdf-viewer {
  width: 100%;
  height: 100%;
  border: none;
}

.office-preview {
  padding: 20px;
  height: calc(100% - 40px);
  overflow: auto;
}

.loading-office {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  height: 100%;
  color: #909399;
}

.image-preview {
  max-width: 100%;
  height: auto;
  display: block;
  margin: 20px auto;
}

.text-preview {
  height: 100%;
  padding: 20px;
}

.text-preview pre {
  font-family: 'Monaco', 'Menlo', 'Ubuntu Mono', monospace;
  font-size: 14px;
  line-height: 1.5;
  color: #303133;
  white-space: pre-wrap;
  word-break: break-word;
}

.no-project {
  display: flex;
  align-items: center;
  justify-content: center;
  height: 100%;
}

/* 中间分隔线 */
.panel-divider {
  width: 1px;
  background: #e4e7ed;
  flex-shrink: 0;
  position: relative;
}

.panel-divider::before {
  content: '';
  position: absolute;
  top: 50%;
  left: 50%;
  transform: translate(-50%, -50%);
  width: 6px;
  height: 6px;
  background: #e4e7ed;
  border-radius: 50%;
}

/* 右侧面板 */
.preview-right-panel {
  width: 50%;
  background: #ffffff;
  border-radius: 0 12px 12px 0;
  border-left: 1px solid #e4e7ed;
  display: flex;
  flex-direction: column;
  min-height: 0;
  position: relative;
}

.right-panel-header {
  flex-shrink: 0;
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 24px 32px;
  background: #ffffff;
  border-bottom: 1px solid #e4e7ed;
  box-shadow: 0 2px 4px rgba(0, 0, 0, 0.05);
  position: relative;
}

.right-panel-header::before {
  content: '';
  position: absolute;
  top: 0;
  left: 0;
  right: 0;
  height: 1px;
  background: linear-gradient(90deg, transparent 0%, rgba(255, 255, 255, 0.6) 50%, transparent 100%);
}

.right-panel-content {
  flex: 1;
  min-height: 0;
  overflow: auto;
  position: relative;
  padding: 20px;
}

/* 右侧面板内容样式 */
.project-info-card,
.processing-progress,
.quick-actions-card,
.analysis-results,
.history-card {
  background: #ffffff;
  border-radius: 12px;
  border: 1px solid #e4e7ed;
  box-shadow: 0 4px 20px rgba(0, 0, 0, 0.1);
  margin-bottom: 20px;
  overflow: hidden;
  animation: slideIn 0.6s ease-out;
}

@keyframes slideIn {
  from {
    opacity: 0;
    transform: translateY(30px) scale(0.95);
  }
  to {
    opacity: 1;
    transform: translateY(0) scale(1);
  }
}

.card-header {
  padding: 20px 24px;
  background: #f8f9fa;
  border-bottom: 1px solid #e4e7ed;
}

.card-header h3 {
  margin: 0;
  font-size: 16px;
  font-weight: 600;
  color: #1a1a1a;
  display: flex;
  align-items: center;
  gap: 8px;
}

.card-header h3::before {
  content: '';
  width: 4px;
  height: 16px;
  background: #409eff;
  border-radius: 2px;
}

.card-content {
  padding: 24px;
}

.info-item {
  display: flex;
  align-items: center;
  margin-bottom: 12px;
  padding: 8px 0;
  border-bottom: 1px solid #f0f2f5;
}

.info-item:last-child {
  border-bottom: none;
  margin-bottom: 0;
}

.info-item .label {
  font-weight: 600;
  color: #409eff;
  font-size: 14px;
  min-width: 80px;
  margin-right: 12px;
}

.info-item .value {
  color: #1a1a1a;
  font-size: 14px;
  font-weight: 500;
  flex: 1;
}

.progress-text {
  margin-top: 12px;
  color: #606266;
  font-size: 14px;
  text-align: center;
}

.action-buttons {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.action-btn {
  width: 100%;
  height: 48px;
  font-size: 16px;
  font-weight: 600;
  border-radius: 8px;
  transition: all 0.3s ease;
}

.action-btn:hover {
  transform: translateY(-1px);
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.15);
}

.action-btn:active {
  transform: translateY(0);
}

.mr-2 {
  margin-right: 8px;
}

.result-item {
  margin-bottom: 16px;
  padding: 16px;
  background: #f8f9fa;
  border-radius: 8px;
  border-left: 4px solid #409eff;
}

.result-item:last-child {
  margin-bottom: 0;
}

.result-title {
  font-weight: 600;
  color: #1a1a1a;
  margin-bottom: 8px;
  font-size: 14px;
}

.result-content {
  color: #606266;
  font-size: 14px;
  line-height: 1.6;
}

.history-item {
  padding: 8px 0;
}

.history-title {
  font-weight: 600;
  color: #1a1a1a;
  margin-bottom: 4px;
  font-size: 14px;
}

.history-description {
  color: #606266;
  font-size: 13px;
  line-height: 1.5;
}

/* 滚动条样式 */
.right-panel-content::-webkit-scrollbar {
  width: 8px;
}

.right-panel-content::-webkit-scrollbar-track {
  background: rgba(228, 231, 237, 0.5);
  border-radius: 4px;
}

.right-panel-content::-webkit-scrollbar-thumb {
  background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
  border-radius: 4px;
  border: 1px solid rgba(255, 255, 255, 0.3);
}

.right-panel-content::-webkit-scrollbar-thumb:hover {
  background: linear-gradient(135deg, #5a6fd8 0%, #6a4190 100%);
}

/* 响应式设计 */
@media (max-width: 1024px) {
  .file-preview-wrapper {
    flex-direction: column;
    min-height: 100vh;
  }
  
  .preview-left-panel,
  .preview-right-panel {
    width: 100%;
    border-radius: 16px;
    box-shadow: 0 4px 20px rgba(0, 0, 0, 0.15);
    margin: 8px;
  }
  
  .preview-left-panel {
    min-height: 300px;
    max-height: 40vh;
    margin-bottom: 8px;
    border-radius: 16px;
  }
  
  .panel-divider {
    display: none;
  }
  
  .preview-right-panel {
    flex: 1;
    min-height: 400px;
    border-radius: 16px;
  }
  
  .left-panel-header,
  .right-panel-header {
    padding: 20px 24px;
  }
  
  .panel-title {
    font-size: 18px;
  }
  
  .title-icon {
    font-size: 20px;
  }
  
  .right-panel-content {
    padding: 16px;
  }
  
  .action-btn {
    height: 44px;
    font-size: 15px;
  }
}

@media (max-width: 768px) {
  .file-preview-wrapper {
    padding: 4px;
  }
  
  .preview-left-panel,
  .preview-right-panel {
    margin: 4px;
    border-radius: 12px;
  }
  
  .left-panel-header,
  .right-panel-header {
    padding: 16px 20px;
  }
  
  .panel-title {
    font-size: 16px;
  }
  
  .title-icon {
    font-size: 18px;
  }
  
  .preview-left-panel {
    min-height: 250px;
    max-height: 35vh;
  }
  
  .preview-right-panel {
    min-height: 350px;
  }
  
  .right-panel-content {
    padding: 12px;
  }
  
  .card-header {
    padding: 16px 20px;
  }
  
  .card-content {
    padding: 20px;
  }
  
  .action-btn {
    height: 40px;
    font-size: 14px;
  }
}

@media (max-width: 480px) {
  .file-preview-wrapper {
    padding: 2px;
  }
  
  .preview-left-panel,
  .preview-right-panel {
    margin: 2px;
    border-radius: 8px;
  }
  
  .left-panel-header,
  .right-panel-header {
    padding: 12px 16px;
  }
  
  .panel-title {
    font-size: 14px;
  }
  
  .title-icon {
    font-size: 16px;
  }
  
  .preview-left-panel {
    min-height: 200px;
    max-height: 30vh;
  }
  
  .preview-right-panel {
    min-height: 300px;
  }
  
  .right-panel-content {
    padding: 8px;
  }
  
  .card-header {
    padding: 12px 16px;
  }
  
  .card-header h3 {
    font-size: 14px;
  }
  
  .card-content {
    padding: 16px;
  }
  
  .action-btn {
    height: 36px;
    font-size: 13px;
  }
  
  .info-item .label {
    font-size: 13px;
    min-width: 70px;
  }
  
  .info-item .value {
    font-size: 13px;
  }
}
</style> 