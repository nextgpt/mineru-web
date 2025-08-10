#!/usr/bin/env python3
"""
测试内容生成功能
"""

import asyncio
import json
from tender_crew import TenderGenerationCrew

async def test_content_generation():
    """测试内容生成功能"""
    
    # 初始化Crew
    crew = TenderGenerationCrew()
    
    # 测试参数
    dataset_id = "98b0d204727b11f0bf8eeed892cd7f54"
    document_id = "6f831ff472e911f0900aeed892cd7f54"
    project_name = "内容生成测试项目"
    
    # 测试大纲
    test_outline = """
# 技术方案大纲

## 1. 项目概述与理解
### 1.1 项目背景分析
### 1.2 需求理解与解读
### 1.3 项目目标与价值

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
### 3.3 质量保证措施

## 4. 服务方案
### 4.1 售后服务体系
### 4.2 技术支持方案
### 4.3 培训服务方案
    """
    
    # 测试不同的设置
    test_cases = [
        {
            "name": "标准质量-中等篇幅",
            "settings": {"length": "medium", "quality": "standard"}
        },
        {
            "name": "专家质量-详细篇幅", 
            "settings": {"length": "long", "quality": "expert"}
        }
    ]
    
    for test_case in test_cases:
        print(f"\n{'='*60}")
        print(f"测试案例: {test_case['name']}")
        print(f"设置: {test_case['settings']}")
        print(f"{'='*60}")
        
        try:
            # 运行内容生成
            result = await crew.run_content_generation(
                outline=test_outline,
                settings=test_case['settings'],
                dataset_id=dataset_id,
                document_id=document_id
            )
            
            if result["success"]:
                print("✅ 内容生成成功!")
                print(f"生成内容长度: {len(result['result'])} 字符")
                print(f"内容预览 (前500字符):")
                print("-" * 50)
                print(result['result'][:500])
                print("-" * 50)
                
                # 保存到文件
                filename = f"test_content_{test_case['settings']['quality']}_{test_case['settings']['length']}.txt"
                with open(filename, 'w', encoding='utf-8') as f:
                    f.write(f"测试案例: {test_case['name']}\n")
                    f.write(f"设置: {json.dumps(test_case['settings'], ensure_ascii=False)}\n")
                    f.write(f"生成时间: {result.get('generation_time', 'N/A')}\n")
                    f.write("="*80 + "\n")
                    f.write(result['result'])
                
                print(f"完整内容已保存到: {filename}")
                
            else:
                print("❌ 内容生成失败!")
                print(f"错误信息: {result.get('error', 'Unknown error')}")
                
        except Exception as e:
            print(f"❌ 测试失败: {e}")
            import traceback
            traceback.print_exc()

if __name__ == "__main__":
    asyncio.run(test_content_generation())