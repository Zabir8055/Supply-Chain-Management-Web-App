document.addEventListener('DOMContentLoaded', function() {
    // Check if user is logged in and is admin
    const user = JSON.parse(localStorage.getItem('user'));
    if (!user) {
        window.location.href = '/';
        return;
    }
    
    if (user.role !== 'admin') {
        window.location.href = '/user/dashboard.html';
        return;
    }
    
    // Set username in navbar
    document.getElementById('username').textContent = user.username;
    
    // Logout functionality
    document.getElementById('logout-btn').addEventListener('click', async function(e) {
        e.preventDefault();
        
        try {
            await fetch('/api/logout');
            localStorage.removeItem('user');
            window.location.href = '/';
        } catch (error) {
            console.error('Logout error:', error);
        }
    });
    
    // Load page-specific content
    const currentPage = window.location.pathname;
    
    if (currentPage.includes('dashboard')) {
        loadDashboardData();
    } else if (currentPage.includes('product')) {
        loadProducts();
        setupProductForms();
    } else if (currentPage.includes('quality')) {
        loadQualityChecks();
        loadProductsForSelect('quality-product');
        setupQualityForm();
    } else if (currentPage.includes('inventory')) {
        loadInventory();
    } else if (currentPage.includes('dispatch')) {
        loadDispatch();
        loadProductsForSelect('dispatch-product');
        setupDispatchForm();
    }
});

// Dashboard functions
async function loadDashboardData() {
    try {
        // Load counts
        const [products, quality, inventory, dispatch] = await Promise.all([
            fetch('/api/products').then(res => res.json()),
            fetch('/api/quality').then(res => res.json()),
            fetch('/api/inventory').then(res => res.json()),
            fetch('/api/dispatch').then(res => res.json())
        ]);
        
        document.getElementById('product-count').textContent = products.length;
        document.getElementById('quality-count').textContent = quality.length;
        document.getElementById('inventory-count').textContent = inventory.length;
        document.getElementById('dispatch-count').textContent = dispatch.length;
        
        // Load recent quality checks
        const recentQualityBody = document.getElementById('recent-quality');
        const recentQuality = quality.slice(0, 5);
        
        recentQualityBody.innerHTML = '';
        recentQuality.forEach(item => {
            const row = document.createElement('tr');
            row.innerHTML = `
                <td>${item.product_name}</td>
                <td>${formatDate(item.date)}</td>
                <td>${item.manufactured_quantity}</td>
                <td>
                    <span class="badge ${item.quality_status === 'approved' ? 'bg-success' : 'bg-danger'}">
                        ${item.quality_status}
                    </span>
                </td>
            `;
            recentQualityBody.appendChild(row);
        });
        
        // Load recent dispatches
        const recentDispatchBody = document.getElementById('recent-dispatch');
        const recentDispatch = dispatch.slice(0, 5);
        
        recentDispatchBody.innerHTML = '';
        recentDispatch.forEach(item => {
            const row = document.createElement('tr');
            row.innerHTML = `
                <td>${item.product_name}</td>
                <td>${formatDate(item.dispatch_date)}</td>
                <td>${item.quantity}</td>
                <td>${item.destination}</td>
            `;
            recentDispatchBody.appendChild(row);
        });
    } catch (error) {
        console.error('Error loading dashboard data:', error);
    }
}

// Product functions
async function loadProducts() {
    try {
        const response = await fetch('/api/products');
        const products = await response.json();
        
        const tableBody = document.getElementById('product-table-body');
        tableBody.innerHTML = '';
        
        products.forEach(product => {
            const dimensions = `${product.length || '-'} × ${product.width || '-'} × ${product.height || '-'}`;
            const row = document.createElement('tr');
            row.innerHTML = `
                <td>${product.id}</td>
                <td>${product.name}</td>
                <td>${product.quantity}</td>
                <td>${dimensions}</td>
                <td>${formatDate(product.created_at)}</td>
                <td>
                    <button class="btn btn-sm btn-primary btn-icon edit-product" data-id="${product.id}">
                        <i class="bi bi-pencil"></i>
                    </button>
                </td>
            `;
            tableBody.appendChild(row);
        });
        
        // Add event listeners to edit buttons
        document.querySelectorAll('.edit-product').forEach(button => {
            button.addEventListener('click', function() {
                const productId = this.getAttribute('data-id');
                const product = products.find(p => p.id == productId);
                
                document.getElementById('edit-product-id').value = product.id;
                document.getElementById('edit-product-name').value = product.name;
                document.getElementById('edit-product-quantity').value = product.quantity;
                document.getElementById('edit-product-length').value = product.length || '';
                document.getElementById('edit-product-width').value = product.width || '';
                document.getElementById('edit-product-height').value = product.height || '';
                
                // Access bootstrap.Modal using the Bootstrap object
                const editModal = new bootstrap.Modal(document.getElementById('editProductModal'));
                editModal.show();
            });
        });
    } catch (error) {
        console.error('Error loading products:', error);
    }
}

function setupProductForms() {
    // Add product form
    document.getElementById('save-product-btn').addEventListener('click', async function() {
        const name = document.getElementById('product-name').value;
        const quantity = document.getElementById('product-quantity').value;
        const length = document.getElementById('product-length').value;
        const width = document.getElementById('product-width').value;
        const height = document.getElementById('product-height').value;
        
        if (!name) {
            alert('Product name is required');
            return;
        }
        
        try {
            const response = await fetch('/api/products', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({
                    name,
                    quantity: parseInt(quantity),
                    length: length ? parseFloat(length) : null,
                    width: width ? parseFloat(width) : null,
                    height: height ? parseFloat(height) : null
                })
            });
            
            if (!response.ok) {
                throw new Error('Failed to create product');
            }
            
            // Close modal and reload products
            const modal = bootstrap.Modal.getInstance(document.getElementById('addProductModal'));
            modal.hide();
            document.getElementById('add-product-form').reset();
            loadProducts();
        } catch (error) {
            console.error('Error creating product:', error);
            alert('Error creating product: ' + error.message);
        }
    });
    
    // Edit product form
    document.getElementById('update-product-btn').addEventListener('click', async function() {
        const id = document.getElementById('edit-product-id').value;
        const name = document.getElementById('edit-product-name').value;
        const quantity = document.getElementById('edit-product-quantity').value;
        const length = document.getElementById('edit-product-length').value;
        const width = document.getElementById('edit-product-width').value;
        const height = document.getElementById('edit-product-height').value;
        
        if (!name) {
            alert('Product name is required');
            return;
        }
        
        try {
            const response = await fetch(`/api/products/${id}`, {
                method: 'PUT',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({
                    name,
                    quantity: parseInt(quantity),
                    length: length ? parseFloat(length) : null,
                    width: width ? parseFloat(width) : null,
                    height: height ? parseFloat(height) : null
                })
            });
            
            if (!response.ok) {
                throw new Error('Failed to update product');
            }
            
            // Close modal and reload products
            const modal = bootstrap.Modal.getInstance(document.getElementById('editProductModal'));
            modal.hide();
            loadProducts();
        } catch (error) {
            console.error('Error updating product:', error);
            alert('Error updating product: ' + error.message);
        }
    });
}

// Quality functions
async function loadQualityChecks() {
    try {
        const response = await fetch('/api/quality');
        const quality = await response.json();
        
        const tableBody = document.getElementById('quality-table-body');
        tableBody.innerHTML = '';
        
        quality.forEach(item => {
            const row = document.createElement('tr');
            row.innerHTML = `
                <td>${item.id}</td>
                <td>${item.product_name}</td>
                <td>${formatDate(item.date)}</td>
                <td>${item.manufactured_quantity}</td>
                <td>
                    <span class="badge ${item.quality_status === 'approved' ? 'bg-success' : 'bg-danger'}">
                        ${item.quality_status}
                    </span>
                </td>
                <td>${item.remark || '-'}</td>
                <td>${formatDate(item.created_at)}</td>
            `;
            tableBody.appendChild(row);
        });
    } catch (error) {
        console.error('Error loading quality checks:', error);
    }
}

function setupQualityForm() {
    document.getElementById('save-quality-btn').addEventListener('click', async function() {
        const product_id = document.getElementById('quality-product').value;
        const date = document.getElementById('quality-date').value;
        const manufactured_quantity = document.getElementById('quality-quantity').value;
        const quality_status = document.getElementById('quality-status').value;
        const remark = document.getElementById('quality-remark').value;
        
        if (!product_id || !date || !manufactured_quantity) {
            alert('Product, date, and quantity are required');
            return;
        }
        
        try {
            const response = await fetch('/api/quality', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({
                    product_id: parseInt(product_id),
                    date,
                    manufactured_quantity: parseInt(manufactured_quantity),
                    quality_status,
                    remark
                })
            });
            
            if (!response.ok) {
                throw new Error('Failed to create quality check');
            }
            
            // Close modal and reload quality checks
            const modal = bootstrap.Modal.getInstance(document.getElementById('addQualityModal'));
            modal.hide();
            document.getElementById('add-quality-form').reset();
            loadQualityChecks();
        } catch (error) {
            console.error('Error creating quality check:', error);
            alert('Error creating quality check: ' + error.message);
        }
    });
}

// Inventory functions
async function loadInventory() {
    try {
        const response = await fetch('/api/inventory');
        const inventory = await response.json();
        
        const tableBody = document.getElementById('inventory-table-body');
        tableBody.innerHTML = '';
        
        inventory.forEach(item => {
            const row = document.createElement('tr');
            row.innerHTML = `
                <td>${item.id}</td>
                <td>${item.product_name}</td>
                <td>${item.available_quantity}</td>
                <td>${formatDate(item.manufacturing_date)}</td>
                <td>${formatDate(item.updated_at)}</td>
            `;
            tableBody.appendChild(row);
        });
    } catch (error) {
        console.error('Error loading inventory:', error);
    }
}

// Dispatch functions
async function loadDispatch() {
    try {
        const response = await fetch('/api/dispatch');
        const dispatch = await response.json();
        
        const tableBody = document.getElementById('dispatch-table-body');
        tableBody.innerHTML = '';
        
        dispatch.forEach(item => {
            const row = document.createElement('tr');
            row.innerHTML = `
                <td>${item.id}</td>
                <td>${item.product_name}</td>
                <td>${item.quantity}</td>
                <td>${item.vehicle_no}</td>
                <td>${formatDate(item.dispatch_date)}</td>
                <td>${item.destination}</td>
                <td>${item.invoice_no}</td>
            `;
            tableBody.appendChild(row);
        });
    } catch (error) {
        console.error('Error loading dispatch records:', error);
    }
}

function setupDispatchForm() {
    // Update available quantity when product is selected
    document.getElementById('dispatch-product').addEventListener('change', async function() {
        const productId = this.value;
        if (!productId) {
            document.getElementById('available-quantity').textContent = 'Available: 0';
            return;
        }
        
        try {
            const response = await fetch('/api/inventory');
            const inventory = await response.json();
            
            const productInventory = inventory.find(item => item.product_id == productId);
            const availableQuantity = productInventory ? productInventory.available_quantity : 0;
            
            document.getElementById('available-quantity').textContent = `Available: ${availableQuantity}`;
        } catch (error) {
            console.error('Error fetching inventory:', error);
        }
    });
    
    // Save dispatch
    document.getElementById('save-dispatch-btn').addEventListener('click', async function() {
        const product_id = document.getElementById('dispatch-product').value;
        const quantity = document.getElementById('dispatch-quantity').value;
        const vehicle_no = document.getElementById('dispatch-vehicle').value;
        const dispatch_date = document.getElementById('dispatch-date').value;
        const destination = document.getElementById('dispatch-destination').value;
        const invoice_no = document.getElementById('dispatch-invoice').value;
        
        if (!product_id || !quantity || !vehicle_no || !dispatch_date || !destination || !invoice_no) {
            alert('All fields are required');
            return;
        }
        
        try {
            const response = await fetch('/api/dispatch', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({
                    product_id: parseInt(product_id),
                    quantity: parseInt(quantity),
                    vehicle_no,
                    dispatch_date,
                    destination,
                    invoice_no
                })
            });
            
            if (!response.ok) {
                const error = await response.json();
                throw new Error(error.message || 'Failed to create dispatch record');
            }
            
            // Close modal and reload dispatch records
            const modal = bootstrap.Modal.getInstance(document.getElementById('addDispatchModal'));
            modal.hide();
            document.getElementById('add-dispatch-form').reset();
            loadDispatch();
        } catch (error) {
            console.error('Error creating dispatch record:', error);
            alert('Error: ' + error.message);
        }
    });
}

// Helper functions
async function loadProductsForSelect(selectId) {
    try {
        const response = await fetch('/api/products');
        const products = await response.json();
        
        const select = document.getElementById(selectId);
        select.innerHTML = '<option value="">Select Product</option>';
        
        products.forEach(product => {
            const option = document.createElement('option');
            option.value = product.id;
            option.textContent = product.name;
            select.appendChild(option);
        });
    } catch (error) {
        console.error('Error loading products for select:', error);
    }
}

function formatDate(dateString) {
    if (!dateString) return '-';
    const date = new Date(dateString);
    return date.toLocaleDateString();
}