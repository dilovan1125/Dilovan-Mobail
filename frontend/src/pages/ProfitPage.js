import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { TrendingUp, DollarSign, ShoppingCart, Package, Calendar } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/card';
import { Badge } from '../components/ui/badge';
import { toast } from 'sonner';

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;
const API = `${BACKEND_URL}/api`;

const ProfitPage = () => {
  const [profitData, setProfitData] = useState({
    total_profit: 0,
    total_revenue: 0,
    total_cost: 0,
    profit_margin: 0
  });
  const [sales, setSales] = useState([]);
  const [todaySales, setTodaySales] = useState({
    total_amount: 0,
    total_sales: 0,
    sales: []
  });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchData();
    
    // Listen for WebSocket updates
    const handleWSUpdate = (event) => {
      const { type } = event.detail;
      if (type === 'sale_created') {
        fetchData();
      }
    };

    window.addEventListener('wsUpdate', handleWSUpdate);
    return () => window.removeEventListener('wsUpdate', handleWSUpdate);
  }, []);

  const fetchData = async () => {
    try {
      const [profitResponse, salesResponse, todayResponse] = await Promise.all([
        axios.get(`${API}/profit`),
        axios.get(`${API}/sales`),
        axios.get(`${API}/sales/today`)
      ]);
      
      setProfitData(profitResponse.data);
      setSales(salesResponse.data);
      setTodaySales(todayResponse.data);
    } catch (error) {
      console.error('Error fetching profit data:', error);
      toast.error('Failed to fetch profit data');
    } finally {
      setLoading(false);
    }
  };

  const formatDate = (dateString) => {
    return new Date(dateString).toLocaleDateString();
  };

  const formatCurrency = (amount) => {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD'
    }).format(amount);
  };

  const getProfitColor = (profit) => {
    if (profit > 0) return 'text-green-600';
    if (profit < 0) return 'text-red-600';
    return 'text-gray-600';
  };

  const calculateTodayProfit = () => {
    let todayProfit = 0;
    let todayCost = 0;
    
    todaySales.sales.forEach(sale => {
      // This is a simplified calculation
      // In a real app, you'd want to store the cost price with each sale
      const estimatedCost = sale.total_amount * 0.6; // Assuming 40% margin
      todayProfit += sale.total_amount - estimatedCost;
      todayCost += estimatedCost;
    });
    
    return { profit: todayProfit, cost: todayCost };
  };

  const todayProfitData = calculateTodayProfit();

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="spinner"></div>
        <span className="ml-3 text-gray-600">Loading profit data...</span>
      </div>
    );
  }

  return (
    <div className="space-y-6 fade-in">
      {/* Header */}
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-3xl font-bold text-gray-900">Profit Analysis</h1>
          <p className="text-gray-600 mt-1">Track your business profitability and financial performance</p>
        </div>
      </div>

      {/* Overall Profit Summary */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        <Card>
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-gray-600">Total Revenue</p>
                <p className="text-2xl font-bold text-blue-600">
                  {formatCurrency(profitData.total_revenue)}
                </p>
              </div>
              <DollarSign className="h-8 w-8 text-blue-600" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-gray-600">Total Cost</p>
                <p className="text-2xl font-bold text-orange-600">
                  {formatCurrency(profitData.total_cost)}
                </p>
              </div>
              <Package className="h-8 w-8 text-orange-600" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-gray-600">Net Profit</p>
                <p className={`text-2xl font-bold ${getProfitColor(profitData.total_profit)}`}>
                  {formatCurrency(profitData.total_profit)}
                </p>
              </div>
              <TrendingUp className={`h-8 w-8 ${getProfitColor(profitData.total_profit).replace('text-', 'text-')}`} />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-gray-600">Profit Margin</p>
                <p className={`text-2xl font-bold ${getProfitColor(profitData.profit_margin)}`}>
                  {profitData.profit_margin.toFixed(1)}%
                </p>
              </div>
              <div className="text-2xl">
                {profitData.profit_margin >= 20 ? '📈' : profitData.profit_margin >= 10 ? '📊' : '📉'}
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Today's Performance */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Calendar className="w-5 h-5" />
              Today's Performance
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="bg-blue-50 p-4 rounded-lg">
                <p className="text-sm text-blue-600 font-medium">Revenue</p>
                <p className="text-xl font-bold text-blue-700">
                  {formatCurrency(todaySales.total_amount)}
                </p>
              </div>
              <div className="bg-green-50 p-4 rounded-lg">
                <p className="text-sm text-green-600 font-medium">Est. Profit</p>
                <p className="text-xl font-bold text-green-700">
                  {formatCurrency(todayProfitData.profit)}
                </p>
              </div>
            </div>
            
            <div className="grid grid-cols-2 gap-4">
              <div className="bg-gray-50 p-4 rounded-lg">
                <p className="text-sm text-gray-600 font-medium">Sales Count</p>
                <p className="text-xl font-bold text-gray-700">{todaySales.total_sales}</p>
              </div>
              <div className="bg-orange-50 p-4 rounded-lg">
                <p className="text-sm text-orange-600 font-medium">Est. Cost</p>
                <p className="text-xl font-bold text-orange-700">
                  {formatCurrency(todayProfitData.cost)}
                </p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <TrendingUp className="w-5 h-5" />
              Profit Insights
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-3">
              <div className="flex justify-between items-center p-3 bg-gray-50 rounded-lg">
                <span className="text-sm font-medium">Profit Status</span>
                <Badge variant={profitData.total_profit > 0 ? "default" : "destructive"}>
                  {profitData.total_profit > 0 ? "Profitable" : "Loss"}
                </Badge>
              </div>
              
              <div className="flex justify-between items-center p-3 bg-gray-50 rounded-lg">
                <span className="text-sm font-medium">Margin Health</span>
                <Badge variant={
                  profitData.profit_margin >= 20 ? "default" :
                  profitData.profit_margin >= 10 ? "secondary" : "destructive"
                }>
                  {profitData.profit_margin >= 20 ? "Excellent" :
                   profitData.profit_margin >= 10 ? "Good" : "Needs Improvement"}
                </Badge>
              </div>
              
              <div className="flex justify-between items-center p-3 bg-gray-50 rounded-lg">
                <span className="text-sm font-medium">Total Sales</span>
                <span className="font-semibold">{sales.length} transactions</span>
              </div>
              
              <div className="flex justify-between items-center p-3 bg-gray-50 rounded-lg">
                <span className="text-sm font-medium">Avg. Sale Value</span>
                <span className="font-semibold">
                  {formatCurrency(sales.length > 0 ? profitData.total_revenue / sales.length : 0)}
                </span>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Recent Sales Performance */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <ShoppingCart className="w-5 h-5" />
            Recent Sales Performance
          </CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          {sales.length === 0 ? (
            <div className="p-12 text-center">
              <ShoppingCart className="h-12 w-12 text-gray-400 mx-auto mb-4" />
              <h3 className="text-lg font-medium text-gray-900 mb-2">No sales data</h3>
              <p className="text-gray-600">Start making sales to see profit analysis</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="table">
                <thead>
                  <tr>
                    <th>Product</th>
                    <th>Quantity</th>
                    <th>Revenue</th>
                    <th>Date</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {sales.slice(0, 10).map((sale) => (
                    <tr key={sale.id}>
                      <td className="font-medium">{sale.product_name}</td>
                      <td>{sale.quantity_sold}</td>
                      <td className="font-semibold text-green-600">
                        {formatCurrency(sale.total_amount)}
                      </td>
                      <td className="text-sm text-gray-600">
                        {formatDate(sale.timestamp)}
                      </td>
                      <td>
                        <Badge variant="default">Completed</Badge>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Profit Tips */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <TrendingUp className="w-5 h-5" />
            Profit Optimization Tips
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="p-4 bg-blue-50 rounded-lg">
              <h3 className="font-semibold text-blue-900 mb-2">Increase Margins</h3>
              <p className="text-sm text-blue-700">
                Review your cost prices and consider negotiating with suppliers to improve profit margins.
              </p>
            </div>
            
            <div className="p-4 bg-green-50 rounded-lg">
              <h3 className="font-semibold text-green-900 mb-2">Monitor Inventory</h3>
              <p className="text-sm text-green-700">
                Focus on high-margin products and reduce investment in low-performing items.
              </p>
            </div>
            
            <div className="p-4 bg-orange-50 rounded-lg">
              <h3 className="font-semibold text-orange-900 mb-2">Track Trends</h3>
              <p className="text-sm text-orange-700">
                Analyze sales patterns to optimize pricing and inventory management strategies.
              </p>
            </div>
            
            <div className="p-4 bg-purple-50 rounded-lg">
              <h3 className="font-semibold text-purple-900 mb-2">Reduce Waste</h3>
              <p className="text-sm text-purple-700">
                Monitor expiring products and implement better stock rotation to minimize losses.
              </p>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
};

export default ProfitPage;