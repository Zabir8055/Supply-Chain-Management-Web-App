document.addEventListener('DOMContentLoaded', function() {
    // Check if user is already logged in
    const user = JSON.parse(localStorage.getItem('user'));
    if (user) {
        redirectToDashboard(user.role);
    }

    // Login form submission
    const loginBtn = document.getElementById('login-btn');
    if (loginBtn) {
        loginBtn.addEventListener('click', async function() {
            const username = document.getElementById('username').value;
            const password = document.getElementById('password').value;
            const errorDiv = document.getElementById('login-error');
            
            if (!username || !password) {
                errorDiv.textContent = 'Please enter both username and password';
                errorDiv.style.display = 'block';
                return;
            }
            
            try {
                const response = await fetch('/api/login', {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json'
                    },
                    body: JSON.stringify({ username, password })
                });
                
                const data = await response.json();
                
                if (!response.ok) {
                    throw new Error(data.message || 'Login failed');
                }
                
                // Save user data to localStorage
                localStorage.setItem('user', JSON.stringify(data.user));
                
                // Redirect based on role
                redirectToDashboard(data.user.role);
                
            } catch (error) {
                errorDiv.textContent = error.message;
                errorDiv.style.display = 'block';
            }
        });
    }
});

function redirectToDashboard(role) {
    if (role === 'admin') {
        window.location.href = '/admin/dashboard.html';
    } else {
        window.location.href = '/user/dashboard.html';
    }
}