#!/usr/bin/env python3
"""
测试段落化内容生成功能
"""

import asyncio
import json
from tender_crew import TenderGenerationCrew

async def test_paragraph_content():
    """测试段落化内容生成功能"""
    
    # 初始化Crew
    crew = TenderGenerationCrew()
    
    # 测试参数
    dataset_id = "98b0d204727b11f0bf8eeed892cd7f54"
    document_id = "6f831ff472e911f0900aeed892cd7f54"
    project_name = "段落化内容测试项目"
    
    # 简化的测试大纲
    test_outline = """
# 技术方案大纲

## 1. 项目概述与理解
### 1.1 项目背景分析
### 1.2 需求理解与解读

## 2. 技术方案设计
### 2.1 总体架构设计
#### 2.1.1 系统架构
#### 2.1.2 技术架构
### 2.2 核心技术方案
#### 2.2.1 关键技术选型
#### 2.2.2 技术实现路径

## 3. 实施方案
### 3.1 实施计划与进度
### 3.2 资源配置方案
    """
    
    # 测试设置
    test_settings = {
        "length": "medium",
        "quality": "standard"
    }
    
    print(f"{'='*60}")
    print(f"测试段落化内容生成")
    print(f"设置: {test_settings}")
    print(f"{'='*60}")
    
    try:
        # 运行内容生成
        result = await crew.run_content_generation(
            outline=test_outline,
            settings=test_settings,
            dataset_id=dataset_id,
            document_id=document_id
        )
        
        if result["success"]:
            print("✅ 内容生成成功!")
            content = result['result']
            print(f"生成内容长度: {len(content)} 字符")
            
            # 分析内容结构
            lines = content.split('\n')
            paragraph_count = 0
            title_count = 0
            
            for line in lines:
                line = line.strip()
                if line.startswith('#'):
                    title_count += 1
                elif len(line) > 100:  # 认为超过100字符的行是段落
                    paragraph_count += 1
            
            print(f"标题数量: {title_count}")
            print(f"段落数量: {paragraph_count}")
            print(f"段落/标题比例: {paragraph_count/title_count if title_count > 0 else 0:.2f}")
            
            # 检查是否有充实的段落内容
            if paragraph_count >= title_count * 0.8:  # 至少80%的标题有对应段落
                print("✅ 段落化程度良好")
            else:
                print("❌ 段落化程度不足，可能只有标题没有内容")
            
            # 显示内容预览
            print(f"\n内容预览 (前1000字符):")
            print("-" * 50)
            print(content[:1000])
            print("-" * 50)
            
            # 保存到文件
            filename = f"test_paragraph_content_{test_settings['quality']}_{test_settings['length']}.txt"
            with open(filename, 'w', encoding='utf-8') as f:
                f.write(f"测试案例: 段落化内容生成\n")
                f.write(f"设置: {json.dumps(test_settings, ensure_ascii=False)}\n")
                f.write(f"标题数量: {title_count}\n")
                f.write(f"段落数量: {paragraph_count}\n")
                f.write(f"段落/标题比例: {paragraph_count/title_count if title_count > 0 else 0:.2f}\n")
                f.write("="*80 + "\n")
                f.write(content)
            
            print(f"完整内容已保存到: {filename}")
            
            # 详细分析段落质量
            print(f"\n段落质量分析:")
            sections = content.split('##')
            for i, section in enumerate(sections[1:], 1):  # 跳过第一个空段
                section_lines = [line.strip() for line in section.split('\n') if line.strip()]
                if section_lines:
                    section_title = section_lines[0]
                    content_lines = [line for line in section_lines[1:] if not line.startswith('#')]
                    content_text = ' '.join(content_lines)
                    
                    print(f"  章节 {i}: {section_title[:30]}...")
                    print(f"    内容长度: {len(content_text)} 字符")
                    if len(content_text) > 300:
                        print(f"    ✅ 内容充实")
                    else:
                        print(f"    ❌ 内容不足")
                
        else:
            print("❌ 内容生成失败!")
            print(f"错误信息: {result.get('error', 'Unknown error')}")
            
    except Exception as e:
        print(f"❌ 测试失败: {e}")
        import traceback
        traceback.print_exc()

if __name__ == "__main__":
    asyncio.run(test_paragraph_content())