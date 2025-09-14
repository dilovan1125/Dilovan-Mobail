import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { Plus, Search, Edit3, Trash2, Package, DollarSign, Hash, Camera } from 'lucide-react';
import BarcodeScannerComponent from "react-qr-barcode-scanner";
import { Button } from '../components/ui/button';
import { Input } from '../components/ui/input';
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/card';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '../components/ui/dialog';
import { Label } from '../components/ui/label';
import { toast } from 'sonner';

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;
const API = `${BACKEND_URL}/api`;

const ProductsPage = () => {
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [isAddDialogOpen, setIsAddDialogOpen] = useState(false);
  const [isEditDialogOpen, setIsEditDialogOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState(null);
  const [scanOpen, setScanOpen] = useState(false);
  const [formData, setFormData] = useState({
    name: '',
    barcode: '',
    cost_price: '',
    selling_price: '',
    quantity: ''
  });

  useEffect(() => {
    fetchProducts();

    const handleWSUpdate = (event) => {
      const { type, data } = event.detail;
      if (type === 'product_created' || type === 'product_updated') {
        fetchProducts();
      } else if (type === 'product_deleted') {
        setProducts(prev => prev.filter(p => p.id !== data.id));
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
      toast.error('فشل في تحميل المنتجات');
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (!formData.name || !formData.cost_price || !formData.selling_price || !formData.quantity) {
      toast.error('يرجى ملء جميع الحقول المطلوبة');
      return;
    }

    try {
      const productData = {
        name: formData.name,
        barcode: formData.barcode || null,
        cost_price: parseFloat(formData.cost_price),
        selling_price: parseFloat(formData.selling_price),
        quantity: parseInt(formData.quantity)
      };

      if (editingProduct) {
        await axios.put(`${API}/products/${editingProduct.id}`, productData);
        toast.success('تم تحديث المنتج بنجاح');
        setIsEditDialogOpen(false);
      } else {
        await axios.post(`${API}/products`, productData);
        toast.success('تم إضافة المنتج بنجاح');
        setIsAddDialogOpen(false);
      }

      resetForm();
      fetchProducts();
    } catch (error) {
      console.error('Error saving product:', error);
      toast.error(error.response?.data?.detail || 'فشل في حفظ المنتج');
    }
  };

  const handleEdit = (product) => {
    setEditingProduct(product);
    setFormData({
      name: product.name,
      barcode: product.barcode || '',
      cost_price: product.cost_price.toString(),
      selling_price: product.selling_price.toString(),
      quantity: product.quantity.toString()
    });
    setIsEditDialogOpen(true);
  };

  const handleDelete = async (productId) => {
    if (!window.confirm('هل أنت متأكد من حذف هذا المنتج؟')) return;
    try {
      await axios.delete(`${API}/products/${productId}`);
      toast.success('تم حذف المنتج بنجاح');
      fetchProducts();
    } catch (error) {
      console.error('Error deleting product:', error);
      toast.error('فشل في حذف المنتج');
    }
  };

  const resetForm = () => {
    setFormData({
      name: '',
      barcode: '',
      cost_price: '',
      selling_price: '',
      quantity: ''
    });
    setEditingProduct(null);
  };

  const filteredProducts = products.filter(product =>
    product.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
    (product.barcode && product.barcode.includes(searchTerm))
  );

  const getQuantityBadgeClass = (quantity) => {
    if (quantity <= 5) return 'quantity-low';
    if (quantity <= 20) return 'quantity-medium';
    return 'quantity-high';
  };

  const numberInput = (field, decimal=false) => (
    <Input
      type="text"
      inputMode={decimal ? "decimal" : "numeric"}
      value={formData[field]}
      onChange={(e) => {
        const re = decimal ? /[^0-9.]/g : /[^0-9]/g;
        setFormData({...formData, [field]: e.target.value.replace(re,'')});
      }}
      placeholder={decimal ? "0.00" : "0"}
      required
    />
  );

  const ProductDialog = ({ isOpen, setIsOpen, title }) => (
    <Dialog open={isOpen} onOpenChange={setIsOpen}>
      <DialogContent className="sm:max-w-[425px]">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Package className="w-5 h-5" />
            {title}
          </DialogTitle>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="name">اسم المنتج *</Label>
            <Input
              id="name"
              value={formData.name}
              onChange={(e) => setFormData({...formData, name: e.target.value})}
              placeholder="أدخل اسم المنتج"
              required
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="barcode">الباركود</Label>
            <div className="flex gap-2">
              <Input
                id="barcode"
                value={formData.barcode}
                onChange={(e) => setFormData({...formData, barcode: e.target.value})}
                placeholder="أدخل الباركود (اختياري)"
              />
              <Button type="button" onClick={() => setScanOpen(!scanOpen)}>
                <Camera className="w-4 h-4" />
              </Button>
            </div>
            {scanOpen && (
              <div className="mt-3">
                <BarcodeScannerComponent
                  width={300}
                  height={300}
                  onUpdate={(err, result) => {
                    if (result) {
                      setFormData({...formData, barcode: result.text});
                      setScanOpen(false);
                      toast.success('تم مسح الباركود بنجاح');
                    }
                  }}
                />
              </div>
            )}
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label>سعر التكلفة *</Label>
              {numberInput('cost_price', true)}
            </div>
            <div className="space-y-2">
              <Label>سعر البيع *</Label>
              {numberInput('selling_price', true)}
            </div>
          </div>

          <div className="space-y-2">
            <Label>الكمية *</Label>
            {numberInput('quantity')}
          </div>

          <div className="flex justify-end space-x-reverse space-x-2 pt-4">
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                setIsOpen(false);
                resetForm();
              }}
            >
              إلغاء
            </Button>
            <Button type="submit" className="bg-indigo-600 hover:bg-indigo-700">
              {editingProduct ? 'تحديث المنتج' : 'إضافة المنتج'}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="spinner"></div>
        <span className="mr-3 text-gray-600">جاري تحميل المنتجات...</span>
      </div>
    );
  }

  return (
    <div className="space-y-6 fade-in">
      <div className="flex justify-between items-center flex-wrap gap-4">
        <div>
          <h1 className="text-3xl font-bold text-gray-900">المنتجات</h1>
          <p className="text-gray-600 mt-1">إدارة المخزون وكتالوج المنتجات</p>
        </div>

        <Dialog open={isAddDialogOpen} onOpenChange={setIsAddDialogOpen}>
          <DialogTrigger asChild>
            <Button className="bg-indigo-600 hover:bg-indigo-700 mobile-btn">
              <Plus className="w-4 h-4 ml-2" />
              إضافة منتج
            </Button>
          </DialogTrigger>
        </Dialog>
      </div>

      <Card>
        <CardContent className="p-4">
          <div className="relative">
            <Search className="absolute right-3 top-3 h-4 w-4 text-gray-400" />
            <Input
              placeholder="البحث في المنتجات بالاسم أو الباركود..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="pr-10"
            />
          </div>
        </CardContent>
      </Card>

      {/* باقي العناصر (الإحصائيات، الشبكة) تبقى كما هي */}
      {/* … نفس الكود السابق لعرض المنتجات مع الأزرار والتحكم بالحذف والتعديل … */}

      <ProductDialog
        isOpen={isAddDialogOpen}
        setIsOpen={setIsAddDialogOpen}
        title="إضافة منتج جديد"
      />
      <ProductDialog
        isOpen={isEditDialogOpen}
        setIsOpen={setIsEditDialogOpen}
        title="تعديل المنتج"
      />
    </div>
  );
};

export default ProductsPage;
