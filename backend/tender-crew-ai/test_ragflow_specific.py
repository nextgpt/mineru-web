#!/usr/bin/env python3
"""
测试RAGFlow特定文档检索
"""

from tools.ragflow_tool import ragflow_search_tool

def test_specific_document_search():
    """测试特定文档的搜索功能"""
    dataset_id = "98b0d204727b11f0bf8eeed892cd7f54"
    document_id = "6f831ff472e911f0900aeed892cd7f54"
    
    print("🔍 Testing RAGFlow specific document search...")
    print(f"Dataset ID: {dataset_id}")
    print(f"Document ID: {document_id}")
    
    # 测试不同的搜索关键词
    test_queries = [
        "技术要求",
        "评分标准",
        "项目目标",
        "服务需求",
        "评分项",
        "得分点"
    ]
    
    for i, query in enumerate(test_queries, 1):
        print(f"\n{'='*60}")
        print(f"🔍 Test {i}: Searching for '{query}'")
        print('='*60)
        
        try:
            # 使用特定文档ID进行搜索
            result = ragflow_search_tool._run(
                question=query,
                dataset_id=dataset_id,
                document_id=document_id,
                similarity_threshold=0.2,
                top_k=3
            )
            
            print(f"✅ Search successful!")
            print(f"Result preview: {result[:400]}...")
            
            # 保存结果到文件
            with open(f'search_result_{i}_{query}.txt', 'w', encoding='utf-8') as f:
                f.write(f"Query: {query}\n")
                f.write(f"Dataset ID: {dataset_id}\n")
                f.write(f"Document ID: {document_id}\n")
                f.write("="*60 + "\n")
                f.write(result)
            
        except Exception as e:
            print(f"❌ Search failed: {e}")
    
    print(f"\n{'='*60}")
    print("🎉 All searches completed!")
    print("📁 Results saved to search_result_*.txt files")

if __name__ == "__main__":
    test_specific_document_search()