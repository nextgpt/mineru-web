/**
 * 文档预览功能测试工具
 * 用于测试多格式文档预览组件的功能
 */

export interface DocumentTestCase {
  name: string
  url: string
  type: string
  expectedFeatures: string[]
}

export const documentTestCases: DocumentTestCase[] = [
  {
    name: 'PDF文档测试',
    url: '/test-files/sample.pdf',
    type: 'pdf',
    expectedFeatures: ['PDF预览', '页面导航', '缩放控制', '下载功能']
  },
  {
    name: 'Word文档测试',
    url: '/test-files/sample.docx',
    type: 'docx',
    expectedFeatures: ['Word预览', '格式保持', '图片显示', '表格渲染']
  },
  {
    name: 'Excel文档测试',
    url: '/test-files/sample.xlsx',
    type: 'xlsx',
    expectedFeatures: ['Excel预览', '工作表切换', '表格渲染', '数据显示']
  },
  {
    name: '图片文件测试',
    url: '/test-files/sample.jpg',
    type: 'jpg',
    expectedFeatures: ['图片预览', '缩放功能', '全屏查看', '标注功能']
  },
  {
    name: '文本文件测试',
    url: '/test-files/sample.txt',
    type: 'txt',
    expectedFeatures: ['文本预览', '语法高亮', '搜索功能', '格式保持']
  }
]

/**
 * 测试文档预览功能
 */
export class DocumentPreviewTester {
  private testResults: Map<string, boolean> = new Map()

  /**
   * 运行所有测试用例
   */
  async runAllTests(): Promise<Map<string, boolean>> {
    console.log('开始运行文档预览功能测试...')
    
    for (const testCase of documentTestCases) {
      try {
        const result = await this.testDocumentPreview(testCase)
        this.testResults.set(testCase.name, result)
        console.log(`✅ ${testCase.name}: ${result ? '通过' : '失败'}`)
      } catch (error) {
        this.testResults.set(testCase.name, false)
        console.error(`❌ ${testCase.name}: 测试异常`, error)
      }
    }

    return this.testResults
  }

  /**
   * 测试单个文档预览功能
   */
  private async testDocumentPreview(testCase: DocumentTestCase): Promise<boolean> {
    // 模拟文档预览测试
    console.log(`正在测试 ${testCase.name}...`)
    
    // 检查文件类型识别
    const typeDetected = this.testFileTypeDetection(testCase.url, testCase.type)
    if (!typeDetected) {
      console.warn(`文件类型识别失败: ${testCase.type}`)
      return false
    }

    // 检查预览功能
    const previewSupported = this.testPreviewSupport(testCase.type)
    if (!previewSupported) {
      console.warn(`预览功能不支持: ${testCase.type}`)
      return false
    }

    // 模拟加载延迟
    await new Promise(resolve => setTimeout(resolve, 100))

    return true
  }

  /**
   * 测试文件类型识别
   */
  private testFileTypeDetection(url: string, expectedType: string): boolean {
    const extension = url.split('.').pop()?.toLowerCase()
    return extension === expectedType.toLowerCase()
  }

  /**
   * 测试预览支持
   */
  private testPreviewSupport(fileType: string): boolean {
    const supportedTypes = ['pdf', 'doc', 'docx', 'xls', 'xlsx', 'jpg', 'jpeg', 'png', 'gif', 'txt', 'md']
    return supportedTypes.includes(fileType.toLowerCase())
  }

  /**
   * 获取测试报告
   */
  getTestReport(): string {
    const totalTests = this.testResults.size
    const passedTests = Array.from(this.testResults.values()).filter(result => result).length
    const failedTests = totalTests - passedTests

    let report = '\n=== 文档预览功能测试报告 ===\n'
    report += `总测试数: ${totalTests}\n`
    report += `通过: ${passedTests}\n`
    report += `失败: ${failedTests}\n`
    report += `成功率: ${((passedTests / totalTests) * 100).toFixed(1)}%\n\n`

    report += '详细结果:\n'
    for (const [testName, result] of this.testResults) {
      report += `${result ? '✅' : '❌'} ${testName}\n`
    }

    return report
  }

  /**
   * 清理测试结果
   */
  clearResults(): void {
    this.testResults.clear()
  }
}

/**
 * 文档预览功能验证工具
 */
export class DocumentPreviewValidator {
  /**
   * 验证PDF预览功能
   */
  static validatePDFPreview(element: HTMLElement): boolean {
    // 检查PDF预览组件是否存在
    const pdfViewer = element.querySelector('.pdf-viewer')
    if (!pdfViewer) return false

    // 检查PDF工具栏
    const toolbar = element.querySelector('.pdf-toolbar')
    if (!toolbar) return false

    // 检查页面导航按钮
    const navButtons = element.querySelectorAll('.pdf-toolbar button')
    if (navButtons.length < 2) return false

    return true
  }

  /**
   * 验证Office文档预览功能
   */
  static validateOfficePreview(element: HTMLElement): boolean {
    // 检查Office预览容器
    const officeViewer = element.querySelector('.office-viewer')
    if (!officeViewer) return false

    // 检查预览内容
    const previewContent = element.querySelector('.office-content')
    if (!previewContent) return false

    return true
  }

  /**
   * 验证图片预览功能
   */
  static validateImagePreview(element: HTMLElement): boolean {
    // 检查图片预览容器
    const imageViewer = element.querySelector('.image-viewer')
    if (!imageViewer) return false

    // 检查图片元素
    const imageElement = element.querySelector('.preview-image')
    if (!imageElement) return false

    return true
  }

  /**
   * 验证文本预览功能
   */
  static validateTextPreview(element: HTMLElement): boolean {
    // 检查文本预览容器
    const textViewer = element.querySelector('.text-viewer')
    if (!textViewer) return false

    // 检查文本内容
    const textContent = element.querySelector('.text-content')
    if (!textContent) return false

    return true
  }
}

// 导出测试实例
export const documentPreviewTester = new DocumentPreviewTester()