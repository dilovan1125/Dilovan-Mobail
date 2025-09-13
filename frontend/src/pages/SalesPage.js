import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { ShoppingCart, Search, Camera, Plus, Minus, DollarSign } from 'lucide-react';
import { Button } from '../components/ui/button';
import { Input } from '../components/ui/input';
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/card';
import { Label } from '../components/ui/label';
import { Badge } from '../components/ui/badge';
import { toast } from 'sonner';

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;
const API = `${BACKEND_URL}/api`;

const SalesPage = () => {
  const [products, setProducts] = useState([]);
  const [cart, setCart] = useState([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [todaySales, setTodaySales] = useState({ total_amount: 0, total_sales: 0 });
  const [loading, setLoading] = useState(true);
  const [isScanning, setIsScanning] = useState(false);

  useEffect(() => {
    fetchProducts();
    fetchTodaySales();
    
    // Listen for WebSocket updates
    const handleWSUpdate = (event) => {
      const { type } = event.detail;
      if (type === 'sale_created') {
        fetchTodaySales();
        fetchProducts(); // Refresh to get updated quantities
      } else if (type === 'product_updated') {
        fetchProducts();
      }
    };

    window.addEventListener('wsUpdate', handleWSUpdate);
    return () => window.removeEventListener('wsUpdate', handleWSUpdate);
  }, []);

  const fetchProducts = async () => {
    try {
      const response = await axios.get(`${API}/products`);
      setProducts(response.data);
    } catch (error) {
      console.error('Error fetching products:', error);
      toast.error('Failed to fetch products');
    } finally {
      setLoading(false);
    }
  };

  const fetchTodaySales = async () => {
    try {
      const response = await axios.get(`${API}/sales/today`);
      setTodaySales(response.data);
    } catch (error) {
      console.error('Error fetching today sales:', error);
    }
  };

  const addToCart = (product) => {
    if (product.quantity <= 0) {
      toast.error('Product is out of stock');
      return;
    }

    const existingItem = cart.find(item => item.id === product.id);
    const currentQuantityInCart = existingItem ? existingItem.quantity : 0;
    
    if (currentQuantityInCart >= product.quantity) {
      toast.error('Cannot add more items than available in stock');
      return;
    }

    if (existingItem) {
      setCart(cart.map(item =>
        item.id === product.id
          ? { ...item, quantity: item.quantity + 1 }
          : item
      ));
    } else {
      setCart([...cart, { ...product, quantity: 1 }]);
    }
    
    toast.success(`${product.name} added to cart`);
  };

  const updateCartQuantity = (productId, newQuantity) => {
    if (newQuantity <= 0) {
      removeFromCart(productId);
      return;
    }

    const product = products.find(p => p.id === productId);
    if (newQuantity > product.quantity) {
      toast.error('Cannot exceed available stock');
      return;
    }

    setCart(cart.map(item =>
      item.id === productId
        ? { ...item, quantity: newQuantity }
        : item
    ));
  };

  const removeFromCart = (productId) => {
    setCart(cart.filter(item => item.id !== productId));
  };

  const calculateCartTotal = () => {
    return cart.reduce((total, item) => total + (item.selling_price * item.quantity), 0);
  };

  const handleCheckout = async () => {
    if (cart.length === 0) {
      toast.error('Cart is empty');
      return;
    }

    try {
      // Process each sale
      for (const item of cart) {
        await axios.post(`${API}/sales`, {
          product_id: item.id,
          quantity_sold: item.quantity
        });
      }

      toast.success('Sale completed successfully!');
      setCart([]);
      fetchProducts();
      fetchTodaySales();
    } catch (error) {
      console.error('Error processing sale:', error);
      toast.error(error.response?.data?.detail || 'Failed to process sale');
    }
  };

  const searchProductByBarcode = async (barcode) => {
    try {
      const response = await axios.get(`${API}/products/barcode/${barcode}`);
      const product = response.data;
      addToCart(product);
      setSearchTerm('');
    } catch (error) {
      toast.error('Product not found with this barcode');
    }
  };

  const handleBarcodeSearch = async () => {
    if (!searchTerm.trim()) return;
    
    // Try to find by barcode first
    await searchProductByBarcode(searchTerm.trim());
  };

  const filteredProducts = products.filter(product =>
    product.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
    (product.barcode && product.barcode.includes(searchTerm))
  );

  const startBarcodeScanning = () => {
    // Placeholder for barcode scanning functionality
    setIsScanning(!isScanning);
    toast.info(isScanning ? 'Barcode scanning stopped' : 'Barcode scanning started (Camera feature coming soon)');
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="spinner"></div>
        <span className="ml-3 text-gray-600">Loading products...</span>
      </div>
    );
  }

  return (
    <div className="space-y-6 fade-in">
      {/* Header */}
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-3xl font-bold text-gray-900">Sales</h1>
          <p className="text-gray-600 mt-1">Process sales and manage transactions</p>
        </div>
      </div>

      {/* Today's Sales Stats */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <Card>
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-gray-600">Today's Sales</p>
                <p className="text-2xl font-bold text-indigo-600">{todaySales.total_sales}</p>
              </div>
              <ShoppingCart className="h-8 w-8 text-indigo-600" />
            </div>
          </CardContent>
        </Card>
        
        <Card>
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-gray-600">Today's Revenue</p>
                <p className="text-2xl font-bold text-green-600">${todaySales.total_amount.toFixed(2)}</p>
              </div>
              <DollarSign className="h-8 w-8 text-green-600" />
            </div>
          </CardContent>
        </Card>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Products Section */}
        <div className="lg:col-span-2 space-y-4">
          {/* Search and Barcode Scanner */}
          <Card>
            <CardContent className="p-4">
              <div className="flex space-x-2">
                <div className="relative flex-1">
                  <Search className="absolute left-3 top-3 h-4 w-4 text-gray-400" />
                  <Input
                    placeholder="Search products or scan barcode..."
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    onKeyPress={(e) => e.key === 'Enter' && handleBarcodeSearch()}
                    className="pl-10"
                  />
                </div>
                <Button
                  onClick={startBarcodeScanning}
                  variant="outline"
                  className={`px-4 ${isScanning ? 'bg-red-50 text-red-600 border-red-200' : ''}`}
                >
                  <Camera className="w-4 h-4" />
                </Button>
                <Button onClick={handleBarcodeSearch} className="bg-indigo-600 hover:bg-indigo-700">
                  Search
                </Button>
              </div>
            </CardContent>
          </Card>

          {/* Products Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {filteredProducts.map((product) => (
              <Card key={product.id} className="hover:shadow-md transition-shadow cursor-pointer">
                <CardContent className="p-4">
                  <div className="flex justify-between items-start mb-2">
                    <h3 className="font-semibold text-gray-900">{product.name}</h3>
                    <Badge variant={product.quantity > 5 ? "default" : "destructive"}>
                      {product.quantity} left
                    </Badge>
                  </div>
                  
                  {product.barcode && (
                    <p className="text-xs text-gray-500 mb-2">#{product.barcode}</p>
                  )}
                  
                  <div className="flex justify-between items-center">
                    <span className="text-lg font-bold text-green-600">
                      ${product.selling_price.toFixed(2)}
                    </span>
                    <Button
                      onClick={() => addToCart(product)}
                      disabled={product.quantity <= 0}
                      size="sm"
                      className="bg-indigo-600 hover:bg-indigo-700"
                    >
                      <Plus className="w-4 h-4 mr-1" />
                      Add
                    </Button>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>

          {filteredProducts.length === 0 && (
            <Card>
              <CardContent className="p-12 text-center">
                <Search className="h-12 w-12 text-gray-400 mx-auto mb-4" />
                <h3 className="text-lg font-medium text-gray-900 mb-2">No products found</h3>
                <p className="text-gray-600">Try adjusting your search terms</p>
              </CardContent>
            </Card>
          )}
        </div>

        {/* Cart Section */}
        <div className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <ShoppingCart className="w-5 h-5" />
                Shopping Cart ({cart.length})
              </CardTitle>
            </CardHeader>
            <CardContent className="p-4">
              {cart.length === 0 ? (
                <p className="text-gray-500 text-center py-8">Cart is empty</p>
              ) : (
                <div className="space-y-4">
                  {cart.map((item) => (
                    <div key={item.id} className="flex items-center justify-between border-b pb-3">
                      <div className="flex-1">
                        <h4 className="font-medium text-sm">{item.name}</h4>
                        <p className="text-xs text-gray-500">${item.selling_price.toFixed(2)} each</p>
                      </div>
                      
                      <div className="flex items-center space-x-2">
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => updateCartQuantity(item.id, item.quantity - 1)}
                          className="h-6 w-6 p-0"
                        >
                          <Minus className="w-3 h-3" />
                        </Button>
                        
                        <span className="text-sm font-medium w-8 text-center">
                          {item.quantity}
                        </span>
                        
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => updateCartQuantity(item.id, item.quantity + 1)}
                          className="h-6 w-6 p-0"
                        >
                          <Plus className="w-3 h-3" />
                        </Button>
                      </div>
                      
                      <div className="ml-3 text-right">
                        <p className="font-semibold text-sm">
                          ${(item.selling_price * item.quantity).toFixed(2)}
                        </p>
                      </div>
                    </div>
                  ))}
                  
                  <div className="border-t pt-4">
                    <div className="flex justify-between items-center mb-4">
                      <span className="text-lg font-semibold">Total:</span>
                      <span className="text-xl font-bold text-green-600">
                        ${calculateCartTotal().toFixed(2)}
                      </span>
                    </div>
                    
                    <Button
                      onClick={handleCheckout}
                      className="w-full bg-green-600 hover:bg-green-700"
                      size="lg"
                    >
                      Complete Sale
                    </Button>
                  </div>
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
};

export default SalesPage;