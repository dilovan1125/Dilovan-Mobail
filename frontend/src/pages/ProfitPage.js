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
      toast.error('فشل في تحميل بيانات الأرباح');
    } finally {
      setLoading(false);
    }
  };

  const formatDate = (dateString) => {
    return new Date(dateString).toLocaleDateString('ar-SA');
  };

  const formatCurrency = (amount) => {
    return new Intl.NumberFormat('ar-SA', {
      style: 'currency',
      currency: 'SAR'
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
        <span className="mr-3 text-gray-600">جاري تحميل بيانات الأرباح...</span>
      </div>
    );
  }

  return (
    <div className="space-y-6 fade-in">
      {/* Header */}
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-3xl font-bold text-gray-900">تحليل الأرباح</h1>
          <p className="text-gray-600 mt-1">تتبع ربحية أعمالك والأداء المالي</p>
        </div>
      </div>

      {/* Overall Profit Summary */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        <Card>
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-gray-600">إجمالي الإيرادات</p>
                <p className="text-2xl font-bold text-blue-600">
                  {profitData.total_revenue.toFixed(2)} ريال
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
                <p className="text-sm font-medium text-gray-600">إجمالي التكلفة</p>
                <p className="text-2xl font-bold text-orange-600">
                  {profitData.total_cost.toFixed(2)} ريال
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
                <p className="text-sm font-medium text-gray-600">صافي الربح</p>
                <p className={`text-2xl font-bold ${getProfitColor(profitData.total_profit)}`}>
                  {profitData.total_profit.toFixed(2)} ريال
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
                <p className="text-sm font-medium text-gray-600">هامش الربح</p>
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
              أداء اليوم
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="bg-blue-50 p-4 rounded-lg">
                <p className="text-sm text-blue-600 font-medium">الإيرادات</p>
                <p className="text-xl font-bold text-blue-700">
                  {todaySales.total_amount.toFixed(2)} ريال
                </p>
              </div>
              <div className="bg-green-50 p-4 rounded-lg">
                <p className="text-sm text-green-600 font-medium">الربح المقدر</p>
                <p className="text-xl font-bold text-green-700">
                  {todayProfitData.profit.toFixed(2)} ريال
                </p>
              </div>
            </div>
            
            <div className="grid grid-cols-2 gap-4">
              <div className="bg-gray-50 p-4 rounded-lg">
                <p className="text-sm text-gray-600 font-medium">عدد المبيعات</p>
                <p className="text-xl font-bold text-gray-700">{todaySales.total_sales}</p>
              </div>
              <div className="bg-orange-50 p-4 rounded-lg">
                <p className="text-sm text-orange-600 font-medium">التكلفة المقدرة</p>
                <p className="text-xl font-bold text-orange-700">
                  {todayProfitData.cost.toFixed(2)} ريال
                </p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <TrendingUp className="w-5 h-5" />
              رؤى الأرباح
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-3">
              <div className="flex justify-between items-center p-3 bg-gray-50 rounded-lg">
                <span className="text-sm font-medium">حالة الربح</span>
                <Badge variant={profitData.total_profit > 0 ? "default" : "destructive"}>
                  {profitData.total_profit > 0 ? "مربح" : "خسارة"}
                </Badge>
              </div>
              
              <div className="flex justify-between items-center p-3 bg-gray-50 rounded-lg">
                <span className="text-sm font-medium">صحة الهامش</span>
                <Badge variant={
                  profitData.profit_margin >= 20 ? "default" :
                  profitData.profit_margin >= 10 ? "secondary" : "destructive"
                }>
                  {profitData.profit_margin >= 20 ? "ممتاز" :
                   profitData.profit_margin >= 10 ? "جيد" : "يحتاج تحسين"}
                </Badge>
              </div>
              
              <div className="flex justify-between items-center p-3 bg-gray-50 rounded-lg">
                <span className="text-sm font-medium">إجمالي المبيعات</span>
                <span className="font-semibold">{sales.length} معاملة</span>
              </div>
              
              <div className="flex justify-between items-center p-3 bg-gray-50 rounded-lg">
                <span className="text-sm font-medium">متوسط قيمة البيع</span>
                <span className="font-semibold">
                  {(sales.length > 0 ? profitData.total_revenue / sales.length : 0).toFixed(2)} ريال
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
            أداء المبيعات الأخيرة
          </CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          {sales.length === 0 ? (
            <div className="p-12 text-center">
              <ShoppingCart className="h-12 w-12 text-gray-400 mx-auto mb-4" />
              <h3 className="text-lg font-medium text-gray-900 mb-2">لا توجد بيانات مبيعات</h3>
              <p className="text-gray-600">ابدأ بالمبيعات لرؤية تحليل الأرباح</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="table">
                <thead>
                  <tr>
                    <th>المنتج</th>
                    <th>الكمية</th>
                    <th>الإيرادات</th>
                    <th>التاريخ</th>
                    <th>الحالة</th>
                  </tr>
                </thead>
                <tbody>
                  {sales.slice(0, 10).map((sale) => (
                    <tr key={sale.id}>
                      <td className="font-medium">{sale.product_name}</td>
                      <td>{sale.quantity_sold}</td>
                      <td className="font-semibold text-green-600">
                        {sale.total_amount.toFixed(2)} ريال
                      </td>
                      <td className="text-sm text-gray-600">
                        {formatDate(sale.timestamp)}
                      </td>
                      <td>
                        <Badge variant="default">مكتملة</Badge>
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
            نصائح تحسين الأرباح
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="p-4 bg-blue-50 rounded-lg">
              <h3 className="font-semibold text-blue-900 mb-2">زيادة الهوامش</h3>
              <p className="text-sm text-blue-700">
                راجع أسعار التكلفة وفكر في التفاوض مع الموردين لتحسين هوامش الربح.
              </p>
            </div>
            
            <div className="p-4 bg-green-50 rounded-lg">
              <h3 className="font-semibold text-green-900 mb-2">مراقبة المخزون</h3>
              <p className="text-sm text-green-700">
                ركز على المنتجات عالية الهامش وقلل الاستثمار في العناصر ضعيفة الأداء.
              </p>
            </div>
            
            <div className="p-4 bg-orange-50 rounded-lg">
              <h3 className="font-semibold text-orange-900 mb-2">تتبع الاتجاهات</h3>
              <p className="text-sm text-orange-700">
                حلل أنماط المبيعات لتحسين استراتيجيات التسعير وإدارة المخزون.
              </p>
            </div>
            
            <div className="p-4 bg-purple-50 rounded-lg">
              <h3 className="font-semibold text-purple-900 mb-2">تقليل الهدر</h3>
              <p className="text-sm text-purple-700">
                راقب المنتجات المنتهية الصلاحية وطبق دوران أفضل للمخزون لتقليل الخسائر.
              </p>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
};

export default ProfitPage;