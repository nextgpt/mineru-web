#!/usr/bin/env python3
"""
直接测试DeepSeek API连接
"""

from openai import OpenAI
from config.settings import settings

def test_deepseek_direct():
    """直接测试DeepSeek API"""
    try:
        print("🔍 Testing DeepSeek API directly...")
        print(f"API Key: {settings.DEEPSEEK_API_KEY[:20]}...")
        
        client = OpenAI(
            api_key=settings.DEEPSEEK_API_KEY, 
            base_url="https://api.deepseek.com"
        )
        
        response = client.chat.completions.create(
            model="deepseek-chat",
            messages=[
                {"role": "system", "content": "You are a helpful assistant"},
                {"role": "user", "content": "你好，请简单介绍一下你自己。"},
            ],
            stream=False
        )
        
        content = response.choices[0].message.content
        print("✅ DeepSeek API connection successful!")
        print(f"Response: {content[:100]}...")
        return True
        
    except Exception as e:
        print(f"❌ DeepSeek API connection failed: {e}")
        return False

if __name__ == "__main__":
    success = test_deepseek_direct()
    exit(0 if success else 1)