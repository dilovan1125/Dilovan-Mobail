import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { FileText, Trash2, Search, Calendar, DollarSign, Package } from 'lucide-react';
import { Button } from '../components/ui/button';
import { Input } from '../components/ui/input';
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/card';
import { Badge } from '../components/ui/badge';
import { toast } from 'sonner';

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;
const API = `${BACKEND_URL}/api`;

const RecordsPage = () => {
  const [records, setRecords] = useState([]);
  const [sales, setSales] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [activeTab, setActiveTab] = useState('all'); // 'all', 'sales', 'products'

  useEffect(() => {
    fetchData();
    
    // Listen for WebSocket updates
    const handleWSUpdate = (event) => {
      const { type } = event.detail;
      if (type === 'sale_created' || type === 'product_created' || type === 'product_updated') {
        fetchData();
      } else if (type === 'record_deleted') {
        fetchData();
      }
    };

    window.addEventListener('wsUpdate', handleWSUpdate);
    return () => window.removeEventListener('wsUpdate', handleWSUpdate);
  }, []);

  const fetchData = async () => {
    try {
      const [recordsResponse, salesResponse] = await Promise.all([
        axios.get(`${API}/records`),
        axios.get(`${API}/sales`)
      ]);
      
      setRecords(recordsResponse.data);
      setSales(salesResponse.data);
    } catch (error) {
      console.error('Error fetching data:', error);
      toast.error('فشل في تحميل السجلات');
    } finally {
      setLoading(false);
    }
  };

  const deleteRecord = async (recordId) => {
    if (!window.confirm('هل أنت متأكد من حذف هذا السجل؟')) {
      return;
    }

    try {
      await axios.delete(`${API}/records/${recordId}`);
      toast.success('تم حذف السجل بنجاح');
      fetchData();
    } catch (error) {
      console.error('Error deleting record:', error);
      toast.error('فشل في حذف السجل');
    }
  };

  const deleteSale = async (saleId) => {
    if (!window.confirm('هل أنت متأكد من حذف هذه المبيعة؟')) {
      return;
    }

    try {
      await axios.delete(`${API}/sales/${saleId}`);
      toast.success('تم حذف المبيعة بنجاح');
      fetchData();
    } catch (error) {
      console.error('Error deleting sale:', error);
      toast.error('فشل في حذف المبيعة');
    }
  };

  const formatDate = (dateString) => {
    return new Date(dateString).toLocaleString('ar-SA');
  };

  const getRecordIcon = (type) => {
    switch (type) {
      case 'sale':
        return <DollarSign className="w-4 h-4 text-green-600" />;
      case 'product_add':
      case 'product_update':
        return <Package className="w-4 h-4 text-blue-600" />;
      default:
        return <FileText className="w-4 h-4 text-gray-600" />;
    }
  };

  const getRecordBadgeVariant = (type) => {
    switch (type) {
      case 'sale':
        return 'default';
      case 'product_add':
        return 'secondary';
      case 'product_update':
        return 'outline';
      default:
        return 'outline';
    }
  };

  const getRecordTypeLabel = (type) => {
    switch (type) {
      case 'sale':
        return 'مبيعة';
      case 'product_add':
        return 'إضافة منتج';
      case 'product_update':
        return 'تحديث منتج';
      case 'product_delete':
        return 'حذف منتج';
      default:
        return 'عملية';
    }
  };

  // Filter records based on search and active tab
  const filteredRecords = records.filter(record => {
    const matchesSearch = record.description.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesTab = activeTab === 'all' || 
                      (activeTab === 'sales' && record.type === 'sale') ||
                      (activeTab === 'products' && record.type.includes('product'));
    return matchesSearch && matchesTab;
  });

  // Filter sales based on search
  const filteredSales = sales.filter(sale =>
    sale.product_name.toLowerCase().includes(searchTerm.toLowerCase())
  );

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="spinner"></div>
        <span className="mr-3 text-gray-600">جاري تحميل السجلات...</span>
      </div>
    );
  }

  return (
    <div className="space-y-6 fade-in">
      {/* Header */}
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-3xl font-bold text-gray-900">السجلات</h1>
          <p className="text-gray-600 mt-1">عرض وإدارة جميع عمليات المبيعات والمنتجات</p>
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <Card>
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-gray-600">إجمالي السجلات</p>
                <p className="text-2xl font-bold text-gray-900">{records.length}</p>
              </div>
              <FileText className="h-8 w-8 text-gray-600" />
            </div>
          </CardContent>
        </Card>
        
        <Card>
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-gray-600">سجلات المبيعات</p>
                <p className="text-2xl font-bold text-green-600">
                  {records.filter(r => r.type === 'sale').length}
                </p>
              </div>
              <DollarSign className="h-8 w-8 text-green-600" />
            </div>
          </CardContent>
        </Card>
        
        <Card>
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-gray-600">عمليات المنتجات</p>
                <p className="text-2xl font-bold text-blue-600">
                  {records.filter(r => r.type.includes('product')).length}
                </p>
              </div>
              <Package className="h-8 w-8 text-blue-600" />
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Search and Filters */}
      <Card>
        <CardContent className="p-4">
          <div className="flex flex-col sm:flex-row gap-4">
            <div className="relative flex-1">
              <Search className="absolute right-3 top-3 h-4 w-4 text-gray-400" />
              <Input
                placeholder="البحث في السجلات..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="pr-10"
              />
            </div>
            
            <div className="flex space-x-reverse space-x-2">
              <Button
                variant={activeTab === 'all' ? 'default' : 'outline'}
                onClick={() => setActiveTab('all')}
                size="sm"
              >
                جميع السجلات
              </Button>
              <Button
                variant={activeTab === 'sales' ? 'default' : 'outline'}
                onClick={() => setActiveTab('sales')}
                size="sm"
              >
                المبيعات فقط
              </Button>
              <Button
                variant={activeTab === 'products' ? 'default' : 'outline'}
                onClick={() => setActiveTab('products')}
                size="sm"
              >
                المنتجات فقط
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Records List */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <FileText className="w-5 h-5" />
            سجلات المعاملات
          </CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          {filteredRecords.length === 0 ? (
            <div className="p-12 text-center">
              <FileText className="h-12 w-12 text-gray-400 mx-auto mb-4" />
              <h3 className="text-lg font-medium text-gray-900 mb-2">لا توجد سجلات</h3>
              <p className="text-gray-600">
                {searchTerm ? 'جرب تعديل مصطلحات البحث' : 'ستظهر السجلات هنا عند القيام بالمعاملات'}
              </p>
            </div>
          ) : (
            <div className="divide-y divide-gray-200">
              {filteredRecords.map((record) => (
                <div key={record.id} className="p-4 hover:bg-gray-50 transition-colors">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center space-x-reverse space-x-3">
                      {getRecordIcon(record.type)}
                      <div>
                        <p className="font-medium text-gray-900">{record.description}</p>
                        <div className="flex items-center space-x-reverse space-x-2 mt-1">
                          <Badge variant={getRecordBadgeVariant(record.type)}>
                            {getRecordTypeLabel(record.type)}
                          </Badge>
                          <span className="text-sm text-gray-500">
                            {formatDate(record.timestamp)}
                          </span>
                        </div>
                      </div>
                    </div>
                    
                    <div className="flex items-center space-x-reverse space-x-3">
                      {record.amount && (
                        <span className="font-semibold text-green-600">
                          {record.amount.toFixed(2)} ريال
                        </span>
                      )}
                      {record.quantity && (
                        <span className="text-sm text-gray-600">
                          الكمية: {record.quantity}
                        </span>
                      )}
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => deleteRecord(record.id)}
                        className="text-red-600 hover:text-red-700"
                      >
                        <Trash2 className="w-4 h-4" />
                      </Button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Detailed Sales Records */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <DollarSign className="w-5 h-5" />
            سجل المبيعات التفصيلي
          </CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          {filteredSales.length === 0 ? (
            <div className="p-12 text-center">
              <DollarSign className="h-12 w-12 text-gray-400 mx-auto mb-4" />
              <h3 className="text-lg font-medium text-gray-900 mb-2">لا توجد مبيعات</h3>
              <p className="text-gray-600">سيظهر تاريخ المبيعات هنا</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="table">
                <thead>
                  <tr>
                    <th>المنتج</th>
                    <th>الكمية</th>
                    <th>سعر الوحدة</th>
                    <th>الإجمالي</th>
                    <th>التاريخ</th>
                    <th>الإجراءات</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredSales.map((sale) => (
                    <tr key={sale.id}>
                      <td className="font-medium">{sale.product_name}</td>
                      <td>{sale.quantity_sold}</td>
                      <td>{sale.selling_price.toFixed(2)} ريال</td>
                      <td className="font-semibold text-green-600">
                        {sale.total_amount.toFixed(2)} ريال
                      </td>
                      <td className="text-sm text-gray-600">
                        {formatDate(sale.timestamp)}
                      </td>
                      <td>
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => deleteSale(sale.id)}
                          className="text-red-600 hover:text-red-700"
                        >
                          <Trash2 className="w-4 h-4" />
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
};

export default RecordsPage;