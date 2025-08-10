#!/usr/bin/env python3
"""
直接测试文档分析功能
"""

from tools.ragflow_tool import ragflow_search_tool
from config.settings import settings

def analyze_document_direct():
    """直接分析文档，不使用CrewAI Agent"""
    try:
        print("🔍 Starting direct document analysis...")
        
        dataset_id = "98b0d204727b11f0bf8eeed892cd7f54"
        document_id = "6f831ff472e911f0900aeed892cd7f54"
        project_name = "招标文档分析测试"
        
        # 1. 项目需求概况分析
        print("📋 Step 1: Analyzing project requirements...")
        requirements_result = ragflow_search_tool._run(
            question="项目的技术要求、服务需求、项目目标、实施要求是什么？",
            dataset_id=dataset_id,
            document_id=document_id
        )
        
        # 2. 需求重要性分析
        print("📊 Step 2: Analyzing requirement importance...")
        importance_result = ragflow_search_tool._run(
            question="评分标准、重要程度、关键要求有哪些？",
            dataset_id=dataset_id,
            document_id=document_id
        )
        
        # 3. 评分项内容分析
        print("🎯 Step 3: Analyzing scoring criteria...")
        scoring_result = ragflow_search_tool._run(
            question="具体的评分项、得分点、评分标准是什么？",
            dataset_id=dataset_id,
            document_id=document_id
        )
        
        # 4. 评分策略分析
        print("📈 Step 4: Analyzing scoring strategy...")
        strategy_result = ragflow_search_tool._run(
            question="客观评分项和主观评分项有哪些？技术方案重点应答评分项是什么？",
            dataset_id=dataset_id,
            document_id=document_id
        )
        
        # 生成分析报告
        analysis_report = f"""
# 招标文档分析报告 - {project_name}

## 1. 项目需求概况
{requirements_result}

## 2. 需求重要性分析
{importance_result}

## 3. 评分项内容分析
{scoring_result}

## 4. 评分策略分析
{strategy_result}

---
分析完成时间: {__import__('datetime').datetime.now().strftime('%Y-%m-%d %H:%M:%S')}
数据集ID: {dataset_id}
文档ID: {document_id}
"""
        
        # 保存分析结果
        with open('direct_analysis_result.txt', 'w', encoding='utf-8') as f:
            f.write(analysis_report)
        
        print("✅ Direct document analysis completed!")
        print(f"📄 Analysis report saved to: direct_analysis_result.txt")
        print(f"📊 Report length: {len(analysis_report)} characters")
        
        return analysis_report
        
    except Exception as e:
        print(f"❌ Direct document analysis failed: {e}")
        return None

if __name__ == "__main__":
    result = analyze_document_direct()
    if result:
        print("\n" + "="*60)
        print("📋 ANALYSIS PREVIEW:")
        print("="*60)
        print(result[:500] + "..." if len(result) > 500 else result)