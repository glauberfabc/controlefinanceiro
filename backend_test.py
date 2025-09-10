#!/usr/bin/env python3
"""
Backend API Testing for Personal Finance App
Tests all endpoints systematically as requested
"""

import requests
import json
from datetime import datetime, timedelta
import uuid
import sys
import os

# Get backend URL from frontend .env file
def get_backend_url():
    try:
        with open('/app/frontend/.env', 'r') as f:
            for line in f:
                if line.startswith('EXPO_PUBLIC_BACKEND_URL='):
                    return line.split('=', 1)[1].strip()
    except:
        pass
    return "https://gestaofinanceira-2.preview.emergentagent.com"

BASE_URL = get_backend_url() + "/api"
print(f"Testing backend at: {BASE_URL}")

class FinanceAPITester:
    def __init__(self):
        self.session = requests.Session()
        self.session.headers.update({
            'Content-Type': 'application/json',
            'Accept': 'application/json'
        })
        self.created_categories = []
        self.created_transactions = []
        
    def test_basic_connectivity(self):
        """Test 1: GET /api/ - Basic connectivity"""
        print("\n=== Test 1: Basic Connectivity ===")
        try:
            response = self.session.get(f"{BASE_URL}/")
            print(f"Status Code: {response.status_code}")
            print(f"Response: {response.json()}")
            
            if response.status_code == 200:
                print("✅ Basic connectivity test PASSED")
                return True
            else:
                print("❌ Basic connectivity test FAILED")
                return False
        except Exception as e:
            print(f"❌ Basic connectivity test FAILED with error: {e}")
            return False
    
    def test_init_categories(self):
        """Test 2: POST /api/init-categories - Initialize default categories"""
        print("\n=== Test 2: Initialize Default Categories ===")
        try:
            response = self.session.post(f"{BASE_URL}/init-categories")
            print(f"Status Code: {response.status_code}")
            print(f"Response: {response.json()}")
            
            if response.status_code == 200:
                print("✅ Initialize categories test PASSED")
                return True
            else:
                print("❌ Initialize categories test FAILED")
                return False
        except Exception as e:
            print(f"❌ Initialize categories test FAILED with error: {e}")
            return False
    
    def test_get_categories(self):
        """Test 3: GET /api/categories - List all categories"""
        print("\n=== Test 3: Get Categories ===")
        try:
            response = self.session.get(f"{BASE_URL}/categories")
            print(f"Status Code: {response.status_code}")
            
            if response.status_code == 200:
                categories = response.json()
                print(f"Found {len(categories)} categories")
                
                # Store some category IDs for later use
                for cat in categories[:3]:  # Store first 3 categories
                    self.created_categories.append(cat)
                    print(f"  - {cat['name']} ({cat['type']}) - ID: {cat['id']}")
                
                print("✅ Get categories test PASSED")
                return True
            else:
                print(f"Response: {response.text}")
                print("❌ Get categories test FAILED")
                return False
        except Exception as e:
            print(f"❌ Get categories test FAILED with error: {e}")
            return False
    
    def test_create_custom_category(self):
        """Test 4: POST /api/categories - Create custom category"""
        print("\n=== Test 4: Create Custom Category ===")
        try:
            custom_category = {
                "name": "Categoria Teste",
                "icon": "star",
                "color": "#FF5722",
                "type": "expense"
            }
            
            response = self.session.post(f"{BASE_URL}/categories", json=custom_category)
            print(f"Status Code: {response.status_code}")
            print(f"Response: {response.json()}")
            
            if response.status_code == 200:
                created_cat = response.json()
                self.created_categories.append(created_cat)
                print("✅ Create custom category test PASSED")
                return True
            else:
                print("❌ Create custom category test FAILED")
                return False
        except Exception as e:
            print(f"❌ Create custom category test FAILED with error: {e}")
            return False
    
    def test_create_transactions(self):
        """Test 5: POST /api/transactions - Create transactions"""
        print("\n=== Test 5: Create Transactions ===")
        
        if not self.created_categories:
            print("❌ No categories available for transaction creation")
            return False
        
        # Test data with realistic Brazilian financial data
        test_transactions = [
            {
                "amount": 3500.00,
                "description": "Salário mensal",
                "category_id": self.created_categories[0]["id"],
                "type": "income",
                "payment_method": "transfer",
                "date": datetime.now().isoformat(),
                "is_recurring": True,
                "recurring_frequency": "monthly"
            },
            {
                "amount": 450.80,
                "description": "Compras no supermercado",
                "category_id": self.created_categories[1]["id"] if len(self.created_categories) > 1 else self.created_categories[0]["id"],
                "type": "expense",
                "payment_method": "card",
                "date": (datetime.now() - timedelta(days=1)).isoformat(),
                "is_recurring": False
            },
            {
                "amount": 89.90,
                "description": "Uber para o trabalho",
                "category_id": self.created_categories[2]["id"] if len(self.created_categories) > 2 else self.created_categories[0]["id"],
                "type": "expense",
                "payment_method": "pix",
                "date": (datetime.now() - timedelta(days=2)).isoformat(),
                "is_recurring": False
            }
        ]
        
        success_count = 0
        for i, transaction in enumerate(test_transactions, 1):
            try:
                print(f"\n--- Creating Transaction {i}: {transaction['description']} ---")
                response = self.session.post(f"{BASE_URL}/transactions", json=transaction)
                print(f"Status Code: {response.status_code}")
                
                if response.status_code == 200:
                    created_transaction = response.json()
                    self.created_transactions.append(created_transaction)
                    print(f"✅ Transaction {i} created successfully - ID: {created_transaction['id']}")
                    success_count += 1
                else:
                    print(f"❌ Transaction {i} creation failed")
                    print(f"Response: {response.text}")
            except Exception as e:
                print(f"❌ Transaction {i} creation failed with error: {e}")
        
        if success_count == len(test_transactions):
            print(f"\n✅ All {success_count} transactions created successfully")
            return True
        else:
            print(f"\n⚠️ Only {success_count}/{len(test_transactions)} transactions created")
            return success_count > 0
    
    def test_get_transactions(self):
        """Test 6: GET /api/transactions - List transactions"""
        print("\n=== Test 6: Get Transactions ===")
        try:
            response = self.session.get(f"{BASE_URL}/transactions")
            print(f"Status Code: {response.status_code}")
            
            if response.status_code == 200:
                transactions = response.json()
                print(f"Found {len(transactions)} transactions")
                
                for trans in transactions[:3]:  # Show first 3
                    print(f"  - {trans['description']}: R$ {trans['amount']} ({trans['type']})")
                
                print("✅ Get transactions test PASSED")
                return True
            else:
                print(f"Response: {response.text}")
                print("❌ Get transactions test FAILED")
                return False
        except Exception as e:
            print(f"❌ Get transactions test FAILED with error: {e}")
            return False
    
    def test_financial_summary(self):
        """Test 7: GET /api/summary - Financial summary"""
        print("\n=== Test 7: Financial Summary ===")
        try:
            response = self.session.get(f"{BASE_URL}/summary")
            print(f"Status Code: {response.status_code}")
            
            if response.status_code == 200:
                summary = response.json()
                print(f"Financial Summary:")
                print(f"  - Total Income: R$ {summary.get('total_income', 0)}")
                print(f"  - Total Expenses: R$ {summary.get('total_expenses', 0)}")
                print(f"  - Balance: R$ {summary.get('balance', 0)}")
                print(f"  - Currency: {summary.get('currency', 'N/A')}")
                
                print("✅ Financial summary test PASSED")
                return True
            else:
                print(f"Response: {response.text}")
                print("❌ Financial summary test FAILED")
                return False
        except Exception as e:
            print(f"❌ Financial summary test FAILED with error: {e}")
            return False
    
    def test_update_transaction(self):
        """Test 8: PUT /api/transactions/{id} - Update transaction"""
        print("\n=== Test 8: Update Transaction ===")
        
        if not self.created_transactions:
            print("❌ No transactions available for update test")
            return False
        
        try:
            transaction_id = self.created_transactions[0]["id"]
            update_data = {
                "amount": 500.00,
                "description": "Salário mensal (atualizado)"
            }
            
            print(f"Updating transaction ID: {transaction_id}")
            response = self.session.put(f"{BASE_URL}/transactions/{transaction_id}", json=update_data)
            print(f"Status Code: {response.status_code}")
            
            if response.status_code == 200:
                updated_transaction = response.json()
                print(f"Updated transaction: {updated_transaction['description']} - R$ {updated_transaction['amount']}")
                print("✅ Update transaction test PASSED")
                return True
            else:
                print(f"Response: {response.text}")
                print("❌ Update transaction test FAILED")
                return False
        except Exception as e:
            print(f"❌ Update transaction test FAILED with error: {e}")
            return False
    
    def test_delete_transaction(self):
        """Test 9: DELETE /api/transactions/{id} - Delete transaction"""
        print("\n=== Test 9: Delete Transaction ===")
        
        if len(self.created_transactions) < 2:
            print("❌ Not enough transactions available for delete test")
            return False
        
        try:
            # Delete the last created transaction
            transaction_id = self.created_transactions[-1]["id"]
            
            print(f"Deleting transaction ID: {transaction_id}")
            response = self.session.delete(f"{BASE_URL}/transactions/{transaction_id}")
            print(f"Status Code: {response.status_code}")
            
            if response.status_code == 200:
                result = response.json()
                print(f"Delete result: {result}")
                print("✅ Delete transaction test PASSED")
                return True
            else:
                print(f"Response: {response.text}")
                print("❌ Delete transaction test FAILED")
                return False
        except Exception as e:
            print(f"❌ Delete transaction test FAILED with error: {e}")
            return False
    
    def run_all_tests(self):
        """Run all tests in sequence"""
        print("🚀 Starting comprehensive backend API testing...")
        print(f"Backend URL: {BASE_URL}")
        
        tests = [
            ("Basic Connectivity", self.test_basic_connectivity),
            ("Initialize Categories", self.test_init_categories),
            ("Get Categories", self.test_get_categories),
            ("Create Custom Category", self.test_create_custom_category),
            ("Create Transactions", self.test_create_transactions),
            ("Get Transactions", self.test_get_transactions),
            ("Financial Summary", self.test_financial_summary),
            ("Update Transaction", self.test_update_transaction),
            ("Delete Transaction", self.test_delete_transaction),
        ]
        
        results = {}
        for test_name, test_func in tests:
            results[test_name] = test_func()
        
        # Summary
        print("\n" + "="*60)
        print("📊 TEST RESULTS SUMMARY")
        print("="*60)
        
        passed = 0
        failed = 0
        
        for test_name, result in results.items():
            status = "✅ PASSED" if result else "❌ FAILED"
            print(f"{test_name:<25} {status}")
            if result:
                passed += 1
            else:
                failed += 1
        
        print(f"\nTotal: {passed + failed} tests")
        print(f"Passed: {passed}")
        print(f"Failed: {failed}")
        
        if failed == 0:
            print("\n🎉 All tests passed! Backend API is working correctly.")
        else:
            print(f"\n⚠️ {failed} test(s) failed. Please check the issues above.")
        
        return failed == 0

if __name__ == "__main__":
    tester = FinanceAPITester()
    success = tester.run_all_tests()
    sys.exit(0 if success else 1)