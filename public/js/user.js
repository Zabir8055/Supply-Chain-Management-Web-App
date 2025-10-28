document.addEventListener('DOMContentLoaded', function() {
    // Check if user is logged in
    const user = JSON.parse(localStorage.getItem('user'));
    if (!user) {
        window.location.href = '/';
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
    } else if (currentPage.includes('quality')) {
        loadQualityChecks();
    } else if (currentPage.includes('inventory')) {
        loadInventory();
    } else if (currentPage.includes('dispatch')) {
        loadDispatch();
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
            `;
            tableBody.appendChild(row);
        });
    } catch (error) {
        console.error('Error loading products:', error);
    }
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

// Helper functions
function formatDate(dateString) {
    if (!dateString) return '-';
    const date = new Date(dateString);
    return date.toLocaleDateString();
}