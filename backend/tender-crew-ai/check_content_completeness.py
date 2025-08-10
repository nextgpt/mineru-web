#!/usr/bin/env python3
"""
检查生成内容的完整性
"""

def check_content_completeness(content: str) -> dict:
    """检查内容完整性"""
    
    # 预期的8个主要章节
    expected_chapters = [
        "1. 项目理解与需求响应",
        "2. 总体技术方案", 
        "3. 详细技术实现方案",
        "4. 系统性能与安全保障",
        "5. 项目实施方案",
        "6. 服务保障方案",
        "7. 风险管控与应急预案",
        "8. 项目优势与承诺"
    ]
    
    # 检查结果
    result = {
        "total_chapters": len(expected_chapters),
        "found_chapters": 0,
        "missing_chapters": [],
        "has_placeholder": False,
        "is_complete": False,
        "content_length": len(content),
        "estimated_pages": len(content) // 800  # 按每页800字估算
    }
    
    # 检查每个章节是否存在
    for i, chapter in enumerate(expected_chapters, 1):
        chapter_patterns = [
            f"## {chapter}",
            f"##  {chapter}",
            f"## {i}. ",
            f"##  {i}. "
        ]
        
        found = False
        for pattern in chapter_patterns:
            if pattern in content:
                found = True
                break
        
        if found:
            result["found_chapters"] += 1
        else:
            result["missing_chapters"].append(chapter)
    
    # 检查是否有占位符
    placeholder_indicators = [
        "[后续章节将按照相同标准继续扩展...]",
        "[继续扩展...]",
        "[省略...]",
        "[待续...]",
        "后续章节",
        "按照相同标准"
    ]
    
    for indicator in placeholder_indicators:
        if indicator in content:
            result["has_placeholder"] = True
            break
    
    # 判断是否完整
    result["is_complete"] = (
        result["found_chapters"] >= 7 and  # 至少找到7个章节
        not result["has_placeholder"] and  # 没有占位符
        result["content_length"] > 20000   # 内容长度超过2万字
    )
    
    return result

def analyze_content_structure(content: str) -> dict:
    """分析内容结构"""
    
    lines = content.split('\n')
    structure = {
        "h1_count": 0,  # # 标题
        "h2_count": 0,  # ## 标题
        "h3_count": 0,  # ### 标题
        "h4_count": 0,  # #### 标题
        "paragraph_count": 0,  # 段落数量
        "empty_sections": []  # 空章节
    }
    
    current_section = None
    section_has_content = False
    
    for line in lines:
        line = line.strip()
        
        if line.startswith('# '):
            structure["h1_count"] += 1
        elif line.startswith('## '):
            if current_section and not section_has_content:
                structure["empty_sections"].append(current_section)
            current_section = line
            section_has_content = False
            structure["h2_count"] += 1
        elif line.startswith('### '):
            structure["h3_count"] += 1
        elif line.startswith('#### '):
            structure["h4_count"] += 1
        elif len(line) > 100:  # 认为超过100字符的行是段落
            structure["paragraph_count"] += 1
            section_has_content = True
    
    # 检查最后一个章节
    if current_section and not section_has_content:
        structure["empty_sections"].append(current_section)
    
    return structure

def generate_completeness_report(content: str) -> str:
    """生成完整性报告"""
    
    completeness = check_content_completeness(content)
    structure = analyze_content_structure(content)
    
    report = f"""
# 投标技术书完整性检查报告

## 基本信息
- 内容总长度: {completeness['content_length']:,} 字符
- 预估页数: {completeness['estimated_pages']} 页
- 生成时间: {datetime.now().strftime('%Y-%m-%d %H:%M:%S')}

## 章节完整性检查
- 预期章节数: {completeness['total_chapters']}
- 已找到章节数: {completeness['found_chapters']}
- 完整性状态: {'✅ 完整' if completeness['is_complete'] else '❌ 不完整'}

### 缺失章节
"""
    
    if completeness['missing_chapters']:
        for chapter in completeness['missing_chapters']:
            report += f"- ❌ {chapter}\n"
    else:
        report += "- ✅ 所有章节都已找到\n"
    
    report += f"""
### 占位符检查
- 是否包含占位符: {'❌ 是' if completeness['has_placeholder'] else '✅ 否'}

## 内容结构分析
- 一级标题数量: {structure['h1_count']}
- 二级标题数量: {structure['h2_count']}
- 三级标题数量: {structure['h3_count']}
- 四级标题数量: {structure['h4_count']}
- 段落数量: {structure['paragraph_count']}

### 空章节检查
"""
    
    if structure['empty_sections']:
        for section in structure['empty_sections']:
            report += f"- ❌ {section}\n"
    else:
        report += "- ✅ 所有章节都有内容\n"
    
    report += f"""
## 质量评估
- 内容丰富度: {'优秀' if completeness['content_length'] > 50000 else '良好' if completeness['content_length'] > 30000 else '一般'}
- 结构完整度: {'优秀' if completeness['found_chapters'] >= 8 else '良好' if completeness['found_chapters'] >= 6 else '需改进'}
- 段落密度: {structure['paragraph_count'] / max(structure['h2_count'], 1):.1f} 段落/章节

## 建议
"""
    
    if not completeness['is_complete']:
        report += "- 🔧 需要重新生成，确保包含所有8个章节\n"
        report += "- 🔧 移除所有占位符，生成实际内容\n"
    
    if structure['empty_sections']:
        report += "- 🔧 为空章节添加具体内容\n"
    
    if completeness['content_length'] < 30000:
        report += "- 🔧 增加内容详细程度，提高总字数\n"
    
    if not completeness['missing_chapters'] and not completeness['has_placeholder']:
        report += "- ✅ 内容完整，质量良好\n"
    
    return report

if __name__ == "__main__":
    # 示例用法
    print("投标技术书完整性检查工具")
    print("=" * 50)
    
    # 这里可以读取实际生成的内容进行检查
    sample_content = """
    # 投标技术方案书
    
    ## 1. 项目理解与需求响应
    本章节内容...
    
    ## 2. 总体技术方案
    本章节内容...
    
    [后续章节将按照相同标准继续扩展...]
    """
    
    result = check_content_completeness(sample_content)
    print(f"完整性检查结果: {result}")
    
    report = generate_completeness_report(sample_content)
    print(report)