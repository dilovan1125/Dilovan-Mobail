import requests
import sys
import json
import uuid
from datetime import datetime
import time

class POSAPITester:
    def __init__(self, base_url="https://quicksync-pos.preview.emergentagent.com"):
        self.base_url = base_url
        self.tests_run = 0
        self.tests_passed = 0
        self.created_products = []
        self.created_sales = []

    def run_test(self, name, method, endpoint, expected_status, data=None, params=None):
        """Run a single API test"""
        url = f"{self.base_url}/api/{endpoint}"
        headers = {'Content-Type': 'application/json'}

        self.tests_run += 1
        print(f"\n🔍 Testing {name}...")
        print(f"   URL: {url}")
        
        try:
            if method == 'GET':
                response = requests.get(url, headers=headers, params=params)
            elif method == 'POST':
                response = requests.post(url, json=data, headers=headers)
            elif method == 'PUT':
                response = requests.put(url, json=data, headers=headers)
            elif method == 'DELETE':
                response = requests.delete(url, headers=headers)

            success = response.status_code == expected_status
            if success:
                self.tests_passed += 1
                print(f"✅ Passed - Status: {response.status_code}")
                try:
                    response_data = response.json()
                    if isinstance(response_data, dict) and len(str(response_data)) < 200:
                        print(f"   Response: {response_data}")
                    elif isinstance(response_data, list):
                        print(f"   Response: List with {len(response_data)} items")
                    return True, response_data
                except:
                    return True, {}
            else:
                print(f"❌ Failed - Expected {expected_status}, got {response.status_code}")
                try:
                    error_data = response.json()
                    print(f"   Error: {error_data}")
                except:
                    print(f"   Error: {response.text}")
                return False, {}

        except Exception as e:
            print(f"❌ Failed - Error: {str(e)}")
            return False, {}

    def test_products_crud(self):
        """Test complete product CRUD operations"""
        print("\n" + "="*50)
        print("TESTING PRODUCTS CRUD OPERATIONS")
        print("="*50)

        # Test GET products (empty initially)
        success, products = self.run_test("Get Products (Initial)", "GET", "products", 200)
        
        # Test CREATE product
        test_product = {
            "name": "Test Product 1",
            "barcode": "123456789",
            "cost_price": 10.0,
            "selling_price": 15.0,
            "quantity": 100
        }
        
        success, created_product = self.run_test("Create Product", "POST", "products", 200, test_product)
        if success and 'id' in created_product:
            product_id = created_product['id']
            self.created_products.append(product_id)
            
            # Test GET single product
            self.run_test("Get Single Product", "GET", f"products/{product_id}", 200)
            
            # Test GET product by barcode
            self.run_test("Get Product by Barcode", "GET", f"products/barcode/{test_product['barcode']}", 200)
            
            # Test UPDATE product
            update_data = {
                "name": "Updated Test Product 1",
                "selling_price": 18.0,
                "quantity": 95
            }
            self.run_test("Update Product", "PUT", f"products/{product_id}", 200, update_data)
            
            # Test GET updated product
            self.run_test("Get Updated Product", "GET", f"products/{product_id}", 200)
        
        # Create additional test products for sales testing
        for i in range(2, 5):
            test_product = {
                "name": f"Test Product {i}",
                "barcode": f"12345678{i}",
                "cost_price": 5.0 + i,
                "selling_price": 10.0 + i,
                "quantity": 50 + i*10
            }
            success, created_product = self.run_test(f"Create Product {i}", "POST", "products", 200, test_product)
            if success and 'id' in created_product:
                self.created_products.append(created_product['id'])

    def test_sales_operations(self):
        """Test sales creation and inventory management"""
        print("\n" + "="*50)
        print("TESTING SALES OPERATIONS")
        print("="*50)

        if not self.created_products:
            print("❌ No products available for sales testing")
            return

        # Test CREATE sale
        for i, product_id in enumerate(self.created_products[:2]):  # Test with first 2 products
            sale_data = {
                "product_id": product_id,
                "quantity_sold": 5 + i
            }
            success, created_sale = self.run_test(f"Create Sale {i+1}", "POST", "sales", 200, sale_data)
            if success and 'id' in created_sale:
                self.created_sales.append(created_sale['id'])

        # Test GET all sales
        self.run_test("Get All Sales", "GET", "sales", 200)
        
        # Test GET today's sales
        self.run_test("Get Today's Sales", "GET", "sales/today", 200)

        # Test insufficient stock scenario
        if self.created_products:
            insufficient_sale = {
                "product_id": self.created_products[0],
                "quantity_sold": 1000  # More than available stock
            }
            self.run_test("Test Insufficient Stock", "POST", "sales", 400, insufficient_sale)

    def test_records_operations(self):
        """Test records retrieval"""
        print("\n" + "="*50)
        print("TESTING RECORDS OPERATIONS")
        print("="*50)

        # Test GET records
        success, records = self.run_test("Get All Records", "GET", "records", 200)
        
        if success and records and len(records) > 0:
            # Test DELETE record (delete first record)
            record_id = records[0]['id']
            self.run_test("Delete Record", "DELETE", f"records/{record_id}", 200)

    def test_profit_calculations(self):
        """Test profit calculations"""
        print("\n" + "="*50)
        print("TESTING PROFIT CALCULATIONS")
        print("="*50)

        success, profit_data = self.run_test("Get Profit Data", "GET", "profit", 200)
        
        if success and profit_data:
            print(f"   Profit Summary:")
            print(f"   - Total Revenue: ${profit_data.get('total_revenue', 0):.2f}")
            print(f"   - Total Cost: ${profit_data.get('total_cost', 0):.2f}")
            print(f"   - Total Profit: ${profit_data.get('total_profit', 0):.2f}")
            print(f"   - Profit Margin: {profit_data.get('profit_margin', 0):.2f}%")

    def test_error_scenarios(self):
        """Test various error scenarios"""
        print("\n" + "="*50)
        print("TESTING ERROR SCENARIOS")
        print("="*50)

        # Test GET non-existent product
        fake_id = str(uuid.uuid4())
        self.run_test("Get Non-existent Product", "GET", f"products/{fake_id}", 404)
        
        # Test GET product by non-existent barcode
        self.run_test("Get Product by Non-existent Barcode", "GET", "products/barcode/nonexistent", 404)
        
        # Test UPDATE non-existent product
        update_data = {"name": "Updated Name"}
        self.run_test("Update Non-existent Product", "PUT", f"products/{fake_id}", 404, update_data)
        
        # Test DELETE non-existent product
        self.run_test("Delete Non-existent Product", "DELETE", f"products/{fake_id}", 404)
        
        # Test CREATE sale with non-existent product
        sale_data = {
            "product_id": fake_id,
            "quantity_sold": 1
        }
        self.run_test("Sale with Non-existent Product", "POST", "sales", 404, sale_data)

    def cleanup(self):
        """Clean up created test data"""
        print("\n" + "="*50)
        print("CLEANING UP TEST DATA")
        print("="*50)

        # Delete created products
        for product_id in self.created_products:
            self.run_test(f"Delete Product {product_id[:8]}...", "DELETE", f"products/{product_id}", 200)

    def run_all_tests(self):
        """Run all API tests"""
        print("🚀 Starting POS API Testing...")
        print(f"Backend URL: {self.base_url}")
        
        start_time = time.time()
        
        # Run all test suites
        self.test_products_crud()
        self.test_sales_operations()
        self.test_records_operations()
        self.test_profit_calculations()
        self.test_error_scenarios()
        
        # Cleanup
        self.cleanup()
        
        end_time = time.time()
        duration = end_time - start_time
        
        # Print final results
        print("\n" + "="*60)
        print("FINAL TEST RESULTS")
        print("="*60)
        print(f"📊 Tests passed: {self.tests_passed}/{self.tests_run}")
        print(f"⏱️  Duration: {duration:.2f} seconds")
        
        if self.tests_passed == self.tests_run:
            print("🎉 All tests passed!")
            return 0
        else:
            print(f"❌ {self.tests_run - self.tests_passed} tests failed")
            return 1

def main():
    tester = POSAPITester()
    return tester.run_all_tests()

if __name__ == "__main__":
    sys.exit(main())