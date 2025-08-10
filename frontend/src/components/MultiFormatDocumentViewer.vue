<template>
  <div class="multi-format-document-viewer">
    <div v-if="loading" class="loading-container">
      <el-skeleton :rows="8" animated />
      <p class="loading-text">正在加载文档...</p>
    </div>
    
    <div v-else class="document-container">
      <!-- 文档信息头部 -->
      <div class="document-header">
        <div class="document-info">
          <div class="document-title">
            <el-icon class="file-icon">
              <component :is="getFileIcon()" />
            </el-icon>
            <span>{{ documentName || '文档预览' }}</span>
          </div>
          <div class="document-meta">
            <span class="file-type">{{ getFileType() }}</span>
            <span class="file-size" v-if="fileSize">{{ formatFileSize(fileSize) }}</span>
            <span class="file-status" :class="getStatusClass()">{{ getDocumentStatus() }}</span>
          </div>
        </div>
        <div class="document-actions">
          <el-button size="small" type="text" @click="refreshDocument">
            <el-icon><Refresh /></el-icon>
          </el-button>
        </div>
      </div>

      <!-- 文档内容区域 -->
      <div class="document-content">
        <!-- PDF 预览 -->
        <div v-if="isPDF" class="pdf-viewer">
          <div v-if="pdfBlobUrl || documentUrl" class="pdf-container">
            <PdfViewer 
              :url="pdfBlobUrl || documentUrl" 
              @load="onDocumentLoad"
              @error="onDocumentError"
            />
          </div>
          <div v-else class="document-placeholder">
            <el-icon size="64" color="#409eff"><Document /></el-icon>
            <h3>{{ documentName || 'PDF文档' }}</h3>
            <p>正在加载PDF文档...</p>
          </div>
        </div>

        <!-- 图片预览 -->
        <div v-else-if="isImage" class="image-viewer">
          <div v-if="documentUrl" class="image-container">
            <el-image 
              :src="documentUrl"
              :preview-src-list="[documentUrl]"
              fit="contain"
              class="preview-image"
              @load="onDocumentLoad"
              @error="onDocumentError"
              @click="handleImageClick"
            >
              <template #error>
                <div class="image-error">
                  <el-icon><Picture /></el-icon>
                  <span>图片加载失败</span>
                </div>
              </template>
            </el-image>
            
            <!-- 图片标注层 -->
            <div v-if="showAnnotation" class="annotation-layer">
              <div 
                v-for="annotation in annotations" 
                :key="annotation.id"
                class="annotation-marker"
                :style="{ left: annotation.x + 'px', top: annotation.y + 'px' }"
                @click="showAnnotationDetail(annotation)"
              >
                <el-icon><EditPen /></el-icon>
                <el-tooltip :content="annotation.text" placement="top">
                  <div class="annotation-dot"></div>
                </el-tooltip>
              </div>
            </div>
          </div>
          <div v-else class="document-placeholder">
            <el-icon size="64" color="#67c23a"><Picture /></el-icon>
            <h3>{{ documentName || '图片文件' }}</h3>
            <p>正在加载{{ getFileType() }}图片...</p>
          </div>
        </div>

        <!-- Office 文档预览 (Word, Excel, PowerPoint) -->
        <div v-else-if="isOfficeDocument" class="office-viewer">
          <div v-if="showOfficePreview && officeContent" class="office-preview-container">
            <div class="office-toolbar" v-if="isExcel">
              <el-select 
                v-model="currentSheet" 
                placeholder="选择工作表" 
                size="small"
                @change="switchSheet"
                v-if="excelSheets.length > 1"
              >
                <el-option
                  v-for="sheet in excelSheets"
                  :key="sheet"
                  :label="sheet"
                  :value="sheet"
                />
              </el-select>
              <span class="sheet-info" v-if="excelSheets.length > 1">
                共 {{ excelSheets.length }} 个工作表
              </span>
            </div>
            <div class="office-content" v-html="officeContent"></div>
          </div>
          <div v-else-if="loadingOffice" class="loading-office">
            <el-icon class="is-loading"><Loading /></el-icon>
            <span>正在加载{{ getFileType() }}文档预览...</span>
          </div>
          <div v-else class="document-placeholder">
            <el-icon size="64" :color="getOfficeIconColor()">
              <component :is="getFileIcon()" />
            </el-icon>
            <h3>{{ documentName || 'Office文档' }}</h3>
            <p>{{ getFileType() }} 文档预览</p>
            <div class="placeholder-actions">
              <el-button :type="getOfficeButtonType()" @click="loadOfficePreview">
                <el-icon><View /></el-icon>
                开始预览
              </el-button>
            </div>
            <div class="preview-note">
              <el-icon><InfoFilled /></el-icon>
              <span>支持Word、Excel文档本地预览</span>
            </div>
          </div>
        </div>

        <!-- 文本文档预览 -->
        <div v-else-if="isTextDocument" class="text-viewer">
          <div class="text-content" v-html="textContent"></div>
        </div>

        <!-- 不支持的文件类型 -->
        <div v-else class="unsupported-viewer">
          <el-empty description="暂不支持此文件格式的预览">
            <template #image>
              <el-icon size="64" color="#c0c4cc"><Document /></el-icon>
            </template>
          </el-empty>
        </div>

        <!-- 错误状态 -->
        <div v-if="error" class="error-viewer">
          <el-empty :description="error">
            <template #image>
              <el-icon size="64" color="#f56c6c"><Warning /></el-icon>
            </template>
            <el-button type="primary" @click="refreshDocument">
              重新加载
            </el-button>
          </el-empty>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted, watch } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { 
  Document, 
  Picture, 
  Refresh, 
  Warning,
  DocumentCopy,
  Files,
  Tickets,
  View,
  InfoFilled,
  Loading,
  EditPen
} from '@element-plus/icons-vue'
import PdfViewer from './PdfViewer.vue'
import DocumentPreviewService from '@/utils/documentPreview'

interface Props {
  documentUrl?: string
  documentName?: string
  fileType?: string
  fileSize?: number
  loading?: boolean
}

const props = withDefaults(defineProps<Props>(), {
  loading: false
})

const emit = defineEmits<{
  refresh: []
  load: []
  error: [error: string]
}>()

// 响应式数据
const error = ref('')
const textContent = ref('')
const showOfficePreview = ref(false)
const pdfBlobUrl = ref('')

// Office文档相关
const officeContent = ref('')
const loadingOffice = ref(false)
const excelWorkbook = ref<any>(null)
const excelSheets = ref<string[]>([])
const currentSheet = ref('')

// 图片标注相关
const showAnnotation = ref(false)
const annotations = ref<any[]>([])

// 计算属性
const isPDF = computed(() => {
  return props.fileType?.toLowerCase() === 'pdf' || 
         props.documentUrl?.toLowerCase().includes('.pdf')
})

const isImage = computed(() => {
  const imageTypes = ['jpg', 'jpeg', 'png', 'gif', 'bmp', 'webp', 'svg']
  return imageTypes.some(type => 
    props.fileType?.toLowerCase() === type || 
    props.documentUrl?.toLowerCase().includes(`.${type}`)
  )
})

const isOfficeDocument = computed(() => {
  const officeTypes = ['doc', 'docx', 'xls', 'xlsx', 'ppt', 'pptx']
  return officeTypes.some(type => 
    props.fileType?.toLowerCase() === type || 
    props.documentUrl?.toLowerCase().includes(`.${type}`)
  )
})

const isWord = computed(() => {
  return props.fileType?.toLowerCase().includes('doc') || 
         props.documentUrl?.toLowerCase().includes('.doc')
})

const isExcel = computed(() => {
  return props.fileType?.toLowerCase().includes('xls') || 
         props.documentUrl?.toLowerCase().includes('.xls')
})

const isPowerPoint = computed(() => {
  return props.fileType?.toLowerCase().includes('ppt') || 
         props.documentUrl?.toLowerCase().includes('.ppt')
})

const isTextDocument = computed(() => {
  const textTypes = ['txt', 'md', 'html', 'xml', 'json']
  return textTypes.some(type => 
    props.fileType?.toLowerCase() === type || 
    props.documentUrl?.toLowerCase().includes(`.${type}`)
  )
})



// 方法
const getFileIcon = () => {
  if (isPDF.value) return Document
  if (isImage.value) return Picture
  if (isOfficeDocument.value) {
    if (props.fileType?.toLowerCase().includes('doc')) return DocumentCopy
    if (props.fileType?.toLowerCase().includes('xls')) return Tickets
    if (props.fileType?.toLowerCase().includes('ppt')) return Files
  }
  return Document
}

const getFileType = () => {
  if (props.fileType) return props.fileType.toUpperCase()
  
  const url = props.documentUrl?.toLowerCase() || ''
  if (url.includes('.pdf')) return 'PDF'
  if (url.includes('.doc')) return url.includes('.docx') ? 'DOCX' : 'DOC'
  if (url.includes('.xls')) return url.includes('.xlsx') ? 'XLSX' : 'XLS'
  if (url.includes('.ppt')) return url.includes('.pptx') ? 'PPTX' : 'PPT'
  if (url.includes('.jpg') || url.includes('.jpeg')) return 'JPEG'
  if (url.includes('.png')) return 'PNG'
  if (url.includes('.gif')) return 'GIF'
  
  return '未知格式'
}

const formatFileSize = (size: number) => {
  if (size < 1024) return `${size} B`
  if (size < 1024 * 1024) return `${(size / 1024).toFixed(1)} KB`
  if (size < 1024 * 1024 * 1024) return `${(size / (1024 * 1024)).toFixed(1)} MB`
  return `${(size / (1024 * 1024 * 1024)).toFixed(1)} GB`
}



const loadTextContent = async () => {
  if (!props.documentUrl || !isTextDocument.value) return
  
  try {
    const response = await fetch(props.documentUrl)
    const text = await response.text()
    
    if (props.fileType?.toLowerCase() === 'html') {
      textContent.value = text
    } else {
      // 对于其他文本格式，进行HTML转义并保持格式
      textContent.value = `<pre>${text.replace(/</g, '&lt;').replace(/>/g, '&gt;')}</pre>`
    }
  } catch (err) {
    error.value = '文本内容加载失败'
    emit('error', error.value)
  }
}

const onDocumentLoad = () => {
  error.value = ''
  emit('load')
}

const onDocumentError = () => {
  error.value = '文档加载失败，请检查文件是否存在或网络连接'
  emit('error', error.value)
}



const refreshDocument = () => {
  error.value = ''
  
  // 重置预览状态
  showOfficePreview.value = false
  officeContent.value = ''
  textContent.value = ''
  excelWorkbook.value = null
  excelSheets.value = []
  currentSheet.value = ''
  
  // 清理 PDF blob URL
  if (pdfBlobUrl.value) {
    URL.revokeObjectURL(pdfBlobUrl.value)
    pdfBlobUrl.value = ''
  }
  
  // 根据文件类型重新加载内容
  if (isTextDocument.value) {
    loadTextContent()
  }
  
  emit('refresh')
}



// 检查URL是否有效（用于判断是否可以直接预览）
const isValidUrl = (url: string) => {
  if (!url) return false
  // 检查是否是有效的HTTP/HTTPS URL
  try {
    const urlObj = new URL(url)
    return urlObj.protocol === 'http:' || urlObj.protocol === 'https:'
  } catch {
    return false
  }
}

// 获取PDF预览URL
const getPDFViewerUrl = () => {
  if (!props.documentUrl) return ''
  // 如果是有效的HTTP URL，使用PDF.js viewer
  if (isValidUrl(props.documentUrl)) {
    return `https://mozilla.github.io/pdf.js/web/viewer.html?file=${encodeURIComponent(props.documentUrl)}`
  }
  return props.documentUrl
}

// 获取Office预览URL
const getOfficePreviewUrl = () => {
  if (!props.documentUrl) return ''
  // 使用Microsoft Office Online预览服务
  return `https://view.officeapps.live.com/op/embed.aspx?src=${encodeURIComponent(props.documentUrl)}`
}





// 加载Office预览（本地预览）
const loadOfficePreview = async () => {
  if (!props.documentUrl) {
    ElMessage.warning('文档URL不可用')
    return
  }

  loadingOffice.value = true
  try {
    if (isWord.value) {
      await previewWordDocument()
    } else if (isExcel.value) {
      await previewExcelDocument()
    } else if (isPowerPoint.value) {
      await previewPowerPointDocument()
    }
    showOfficePreview.value = true
    ElMessage.success('Office文档预览加载完成')
  } catch (error) {
    console.error('Office preview error:', error)
    error.value = 'Office文档预览失败：' + (error as Error).message
    ElMessage.error(error.value)
  } finally {
    loadingOffice.value = false
  }
}

// 添加图片标注
const addAnnotation = (x: number, y: number, text: string) => {
  const annotation = {
    id: Date.now(),
    x,
    y,
    text
  }
  annotations.value.push(annotation)
  ElMessage.success('标注添加成功')
}

// Word文档预览
const previewWordDocument = async () => {
  try {
    const mammoth = await import('mammoth')
    const response = await fetch(props.documentUrl!)
    const arrayBuffer = await response.arrayBuffer()
    const result = await mammoth.convertToHtml({ arrayBuffer })
    officeContent.value = result.value
  } catch (error) {
    throw new Error('Word文档预览失败')
  }
}

// Excel文档预览
const previewExcelDocument = async () => {
  try {
    const XLSX = await import('xlsx')
    const response = await fetch(props.documentUrl!)
    const arrayBuffer = await response.arrayBuffer()
    const workbook = XLSX.read(arrayBuffer, { type: 'array' })
    
    // 保存工作簿引用
    excelWorkbook.value = workbook
    excelSheets.value = workbook.SheetNames
    currentSheet.value = workbook.SheetNames[0]
    
    // 渲染第一个工作表
    renderExcelSheet(currentSheet.value)
  } catch (error) {
    throw new Error('Excel文档预览失败')
  }
}

// 渲染Excel工作表
const renderExcelSheet = (sheetName: string) => {
  if (!excelWorkbook.value) return
  
  const sheet = excelWorkbook.value.Sheets[sheetName]
  const sheetHtml = excelWorkbook.value.utils.sheet_to_html(sheet, {
    tableClass: 'excel-table',
    editable: false
  })
  
  officeContent.value = `
    <div class="excel-sheet-container">
      <div class="excel-sheet-content">
        ${sheetHtml}
      </div>
    </div>
  `
}

// 切换Excel工作表
const switchSheet = (sheetName: string) => {
  currentSheet.value = sheetName
  renderExcelSheet(sheetName)
}

// PowerPoint文档预览
const previewPowerPointDocument = async () => {
  // PowerPoint预览暂时显示提示信息
  officeContent.value = `
    <div class="ppt-preview-placeholder">
      <div class="placeholder-content">
        <div class="ppt-icon">
          <svg width="64" height="64" viewBox="0 0 24 24" fill="#d24726">
            <path d="M14,2H6A2,2 0 0,0 4,4V20A2,2 0 0,0 6,22H18A2,2 0 0,0 20,20V8L14,2M18,20H6V4H13V9H18V20Z" />
          </svg>
        </div>
        <h3>PowerPoint文档预览</h3>
        <p>PowerPoint文档预览功能正在开发中</p>
        <p>建议下载文件后使用Office软件查看完整内容</p>
        <div class="ppt-features">
          <p><strong>支持的功能：</strong></p>
          <ul>
            <li>文档信息显示</li>
            <li>文件下载</li>
            <li>基本格式识别</li>
          </ul>
        </div>
      </div>
    </div>
  `
}



// 获取Office图标颜色
const getOfficeIconColor = () => {
  const fileType = props.fileType?.toLowerCase() || ''
  if (fileType.includes('doc')) return '#2b579a'
  if (fileType.includes('xls')) return '#217346'
  if (fileType.includes('ppt')) return '#d24726'
  return '#409eff'
}

// 获取Office按钮类型
const getOfficeButtonType = () => {
  const fileType = props.fileType?.toLowerCase() || ''
  if (fileType.includes('doc')) return 'primary'
  if (fileType.includes('xls')) return 'success'
  if (fileType.includes('ppt')) return 'danger'
  return 'primary'
}



// 获取文档状态
const getDocumentStatus = () => {
  if (props.loading) return '加载中'
  if (error.value) return '加载失败'
  if (props.documentUrl && isValidUrl(props.documentUrl)) return '可预览'
  if (props.documentUrl) return '待预览'
  return '无文档'
}

// 获取状态样式类
const getStatusClass = () => {
  if (props.loading) return 'status-loading'
  if (error.value) return 'status-error'
  if (props.documentUrl && isValidUrl(props.documentUrl)) return 'status-ready'
  if (props.documentUrl) return 'status-pending'
  return 'status-none'
}

// 图片点击处理（用于添加标注）
const handleImageClick = (event: MouseEvent) => {
  if (!showAnnotation.value) return
  
  const rect = (event.target as HTMLElement).getBoundingClientRect()
  const x = event.clientX - rect.left
  const y = event.clientY - rect.top
  
  // 弹出输入框让用户输入标注内容
  ElMessageBox.prompt('请输入标注内容', '添加标注', {
    confirmButtonText: '确定',
    cancelButtonText: '取消',
    inputPattern: /.+/,
    inputErrorMessage: '标注内容不能为空'
  }).then(({ value }) => {
    addAnnotation(x, y, value)
  }).catch(() => {
    // 用户取消
  })
}

// 显示标注详情
const showAnnotationDetail = (annotation: any) => {
  ElMessageBox.alert(annotation.text, '标注详情', {
    confirmButtonText: '确定'
  })
}

// 监听文档URL变化，自动开始预览
watch(() => props.documentUrl, () => {
  if (props.documentUrl) {
    autoStartPreview()
  }
}, { immediate: true })

// 组件挂载时自动开始预览
onMounted(() => {
  autoStartPreview()
})

// 自动开始预览
const autoStartPreview = async () => {
  if (isTextDocument.value) {
    loadTextContent()
  } else if (isOfficeDocument.value && props.documentUrl) {
    // Office 文档自动开始预览
    loadOfficePreview()
  } else if (isPDF.value && props.documentUrl) {
    // PDF 文档需要获取认证的 blob URL
    await loadPDFPreview()
  }
}

// 加载PDF预览
const loadPDFPreview = async () => {
  if (!props.documentUrl) return
  
  try {
    console.log('[PDF] Loading PDF with authentication:', props.documentUrl)
    const blobUrl = await DocumentPreviewService.getAuthenticatedBlobUrl(props.documentUrl)
    
    if (blobUrl) {
      pdfBlobUrl.value = blobUrl
      console.log('[PDF] PDF blob URL created successfully')
    } else {
      console.warn('[PDF] Failed to create blob URL, using original URL')
      // 如果无法获取 blob URL，直接使用原始 URL
    }
  } catch (error) {
    console.error('[PDF] Failed to load PDF:', error)
    error.value = 'PDF文档加载失败'
    emit('error', error.value)
  }
}
</script>

<style scoped>
.multi-format-document-viewer {
  height: 100%;
  display: flex;
  flex-direction: column;
  background: #ffffff;
  border-radius: 8px;
  overflow: hidden;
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

.document-container {
  height: 100%;
  display: flex;
  flex-direction: column;
}

.document-header {
  flex-shrink: 0;
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 16px 20px;
  background: #f8f9fa;
  border-bottom: 1px solid #e4e7ed;
}

.document-info {
  flex: 1;
}

.document-title {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 16px;
  font-weight: 600;
  color: #1a1a1a;
  margin-bottom: 4px;
}

.file-icon {
  color: #409eff;
  font-size: 18px;
}

.document-meta {
  display: flex;
  align-items: center;
  gap: 12px;
  font-size: 12px;
  color: #909399;
}

.file-type {
  background: #409eff;
  color: white;
  padding: 2px 6px;
  border-radius: 4px;
  font-weight: 500;
}

.file-status {
  padding: 2px 6px;
  border-radius: 4px;
  font-size: 11px;
  font-weight: 500;
}

.status-loading {
  background: #e6a23c;
  color: white;
}

.status-error {
  background: #f56c6c;
  color: white;
}

.status-ready {
  background: #67c23a;
  color: white;
}

.status-pending {
  background: #909399;
  color: white;
}

.status-none {
  background: #dcdfe6;
  color: #606266;
}

.document-actions {
  display: flex;
  align-items: center;
  gap: 16px;
}

.view-mode-toggle {
  display: flex;
  align-items: center;
}

.action-buttons {
  display: flex;
  gap: 8px;
}

.search-bar {
  flex-shrink: 0;
  padding: 12px 20px;
  background: #f0f2f5;
  border-bottom: 1px solid #e4e7ed;
}

.search-container {
  display: flex;
  align-items: center;
  gap: 12px;
}

.search-controls {
  display: flex;
  align-items: center;
  gap: 8px;
}

.search-info {
  font-size: 12px;
  color: #606266;
  min-width: 60px;
  text-align: center;
}

.document-content {
  flex: 1;
  position: relative;
  overflow: hidden;
  display: flex;
}

.document-content.split-view {
  gap: 1px;
  background: #e4e7ed;
}

.origin-viewer,
.markdown-viewer {
  flex: 1;
  background: #ffffff;
  overflow: hidden;
  display: flex;
  flex-direction: column;
}

.origin-viewer.half-width,
.markdown-viewer.half-width {
  flex: 0 0 50%;
}

.loading-markdown,
.loading-office {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  height: 100%;
  color: #909399;
  gap: 12px;
}

.empty-markdown {
  display: flex;
  align-items: center;
  justify-content: center;
  height: 100%;
}

.markdown-content {
  flex: 1;
  padding: 20px;
  overflow: auto;
  line-height: 1.6;
  color: #333;
}

.markdown-content h1 {
  font-size: 2em;
  margin: 0.67em 0;
  border-bottom: 1px solid #eaecef;
  padding-bottom: 0.3em;
}

.markdown-content h2 {
  font-size: 1.5em;
  margin: 0.83em 0;
  border-bottom: 1px solid #eaecef;
  padding-bottom: 0.3em;
}

.markdown-content h3 {
  font-size: 1.25em;
  margin: 1em 0;
}

.markdown-content blockquote {
  margin: 1em 0;
  padding: 0 1em;
  color: #6a737d;
  border-left: 0.25em solid #dfe2e5;
}

.markdown-content li {
  margin: 0.5em 0;
}

.office-content {
  flex: 1;
  padding: 16px;
  overflow: auto;
}

.office-toolbar {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 12px 16px;
  background: #f8f9fa;
  border-bottom: 1px solid #e4e7ed;
  flex-shrink: 0;
}

.sheet-info {
  font-size: 12px;
  color: #909399;
}

.excel-sheet-container {
  height: 100%;
  overflow: auto;
}

.excel-sheet-content {
  padding: 16px;
}

.excel-sheet {
  margin-bottom: 24px;
}

.sheet-title {
  font-size: 16px;
  font-weight: 600;
  color: #1a1a1a;
  margin-bottom: 12px;
  padding: 8px 12px;
  background: #f8f9fa;
  border-radius: 4px;
}

/* Excel表格样式 */
:deep(.excel-table) {
  width: 100%;
  border-collapse: collapse;
  font-size: 12px;
  font-family: Arial, sans-serif;
}

:deep(.excel-table td) {
  border: 1px solid #d0d7de;
  padding: 4px 8px;
  min-width: 60px;
  max-width: 200px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  background: #fff;
}

:deep(.excel-table th) {
  border: 1px solid #d0d7de;
  padding: 4px 8px;
  background: #f6f8fa;
  font-weight: 600;
  text-align: center;
}

:deep(.excel-table tr:nth-child(even) td) {
  background: #f8f9fa;
}

:deep(.excel-table tr:hover td) {
  background: #e6f0ff;
}

.ppt-preview-placeholder {
  display: flex;
  align-items: center;
  justify-content: center;
  height: 100%;
  text-align: center;
  background: linear-gradient(135deg, #f5f7fa 0%, #c3cfe2 100%);
}

.placeholder-content {
  padding: 40px;
  background: rgba(255, 255, 255, 0.9);
  border-radius: 12px;
  box-shadow: 0 8px 32px rgba(0, 0, 0, 0.1);
  max-width: 400px;
}

.ppt-icon {
  margin-bottom: 16px;
}

.placeholder-content h3 {
  margin: 16px 0 8px 0;
  color: #333;
  font-size: 18px;
  font-weight: 600;
}

.placeholder-content p {
  margin: 8px 0;
  color: #666;
  font-size: 14px;
  line-height: 1.5;
}

.ppt-features {
  margin-top: 20px;
  text-align: left;
  background: #f8f9fa;
  padding: 16px;
  border-radius: 8px;
}

.ppt-features p {
  margin: 0 0 8px 0;
  font-weight: 600;
  color: #333;
}

.ppt-features ul {
  margin: 8px 0 0 0;
  padding-left: 20px;
}

.ppt-features li {
  margin: 4px 0;
  color: #666;
  font-size: 13px;
}

.pdf-viewer,
.office-viewer {
  height: 100%;
}

.pdf-frame,
.office-frame {
  width: 100%;
  height: 100%;
  border: none;
}

.image-viewer {
  height: 100%;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 20px;
  background: #f8f9fa;
}

.preview-image {
  max-width: 100%;
  max-height: 100%;
  border-radius: 8px;
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.1);
}

.image-error {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
  color: #c0c4cc;
  font-size: 14px;
}

.text-viewer {
  height: 100%;
  overflow: auto;
  padding: 20px;
  background: #ffffff;
}

.text-content {
  line-height: 1.6;
  color: #1a1a1a;
  font-size: 14px;
  font-family: 'Monaco', 'Menlo', 'Ubuntu Mono', monospace;
}

.text-content pre {
  margin: 0;
  white-space: pre-wrap;
  word-wrap: break-word;
}

.unsupported-viewer,
.error-viewer {
  height: 100%;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 40px 20px;
  background: #f8f9fa;
}

.document-placeholder {
  height: 100%;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 40px 20px;
  background: #f8f9fa;
  text-align: center;
}

.document-placeholder h3 {
  margin: 16px 0 8px 0;
  color: #333;
  font-size: 18px;
  font-weight: 600;
}

.document-placeholder p {
  margin: 0 0 24px 0;
  color: #666;
  font-size: 14px;
  line-height: 1.5;
}

.pdf-container,
.image-container {
  height: 100%;
  width: 100%;
  position: relative;
}

.placeholder-actions {
  display: flex;
  gap: 12px;
  justify-content: center;
  flex-wrap: wrap;
  margin-bottom: 16px;
}

.preview-note {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  font-size: 12px;
  color: #909399;
  margin-top: 12px;
}

.office-preview-container {
  height: 100%;
  width: 100%;
  position: relative;
}

.office-frame {
  width: 100%;
  height: 100%;
  border: none;
  border-radius: 4px;
}

/* 标注相关样式 */
.annotation-layer {
  position: absolute;
  top: 0;
  left: 0;
  width: 100%;
  height: 100%;
  pointer-events: none;
}

.annotation-marker {
  position: absolute;
  pointer-events: all;
  cursor: pointer;
  z-index: 10;
}

.annotation-dot {
  width: 12px;
  height: 12px;
  background: #409eff;
  border: 2px solid white;
  border-radius: 50%;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.2);
  animation: pulse 2s infinite;
}

@keyframes pulse {
  0% {
    transform: scale(1);
    opacity: 1;
  }
  50% {
    transform: scale(1.2);
    opacity: 0.7;
  }
  100% {
    transform: scale(1);
    opacity: 1;
  }
}

.annotation-marker:hover .annotation-dot {
  background: #67c23a;
  transform: scale(1.3);
}

/* 滚动条样式 */
.text-viewer::-webkit-scrollbar {
  width: 8px;
}

.text-viewer::-webkit-scrollbar-track {
  background: rgba(228, 231, 237, 0.5);
  border-radius: 4px;
}

.text-viewer::-webkit-scrollbar-thumb {
  background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
  border-radius: 4px;
}

.text-viewer::-webkit-scrollbar-thumb:hover {
  background: linear-gradient(135deg, #5a6fd8 0%, #6a4190 100%);
}

/* Word文档样式 */
:deep(.office-content h1) {
  font-size: 24px;
  font-weight: 700;
  color: #1a1a1a;
  margin: 24px 0 16px 0;
  padding-bottom: 8px;
  border-bottom: 2px solid #e4e7ed;
}

:deep(.office-content h2) {
  font-size: 20px;
  font-weight: 600;
  color: #1a1a1a;
  margin: 20px 0 12px 0;
}

:deep(.office-content h3) {
  font-size: 16px;
  font-weight: 600;
  color: #1a1a1a;
  margin: 16px 0 8px 0;
}

:deep(.office-content p) {
  font-size: 14px;
  line-height: 1.6;
  color: #333;
  margin: 8px 0;
  text-align: justify;
}

:deep(.office-content ul),
:deep(.office-content ol) {
  margin: 12px 0;
  padding-left: 24px;
}

:deep(.office-content li) {
  font-size: 14px;
  line-height: 1.6;
  color: #333;
  margin: 4px 0;
}

:deep(.office-content table) {
  width: 100%;
  border-collapse: collapse;
  margin: 16px 0;
  font-size: 13px;
}

:deep(.office-content table td),
:deep(.office-content table th) {
  border: 1px solid #d0d7de;
  padding: 8px 12px;
  text-align: left;
}

:deep(.office-content table th) {
  background: #f6f8fa;
  font-weight: 600;
}

:deep(.office-content blockquote) {
  margin: 16px 0;
  padding: 12px 16px;
  background: #f8f9fa;
  border-left: 4px solid #409eff;
  color: #666;
  font-style: italic;
}

:deep(.office-content strong) {
  font-weight: 600;
  color: #1a1a1a;
}

:deep(.office-content em) {
  font-style: italic;
  color: #666;
}

/* 响应式设计 */
@media (max-width: 768px) {
  .document-header {
    padding: 12px 16px;
  }
  
  .document-title {
    font-size: 14px;
  }
  
  .file-icon {
    font-size: 16px;
  }
  
  .document-meta {
    font-size: 11px;
  }
  
  .text-viewer {
    padding: 16px;
  }
  
  .text-content {
    font-size: 13px;
  }
  
  .office-toolbar {
    padding: 8px 12px;
    flex-direction: column;
    align-items: stretch;
    gap: 8px;
  }
  
  :deep(.excel-table) {
    font-size: 11px;
  }
  
  :deep(.excel-table td),
  :deep(.excel-table th) {
    padding: 2px 4px;
    min-width: 40px;
  }
}

@media (max-width: 480px) {
  .document-header {
    padding: 10px 12px;
  }
  
  .document-title {
    font-size: 13px;
  }
  
  .document-meta {
    flex-direction: column;
    align-items: flex-start;
    gap: 4px;
  }
  
  .text-viewer {
    padding: 12px;
  }
  
  .text-content {
    font-size: 12px;
  }
}
</style>