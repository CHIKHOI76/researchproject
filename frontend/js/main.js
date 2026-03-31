// Global header/account state functions (moved from header.html script block)

function getCartKey() {
    const token = localStorage.getItem('authToken');
    if (token && token.includes('-')) {
        const username = token.split('-')[0];
        return `cart_${username}`;
    }
    return 'cart_guest';
}

function normalizeCart(cart) {
    // Support old format [id, id] and new format [{book_id, quantity}]
    if (!Array.isArray(cart)) return [];
    if (cart.length === 0) return [];

    if (typeof cart[0] === 'number' || typeof cart[0] === 'string') {
        const count = {};
        cart.forEach(item => {
            const id = Number(item);
            if (!Number.isNaN(id) && id > 0) count[id] = (count[id] || 0) + 1;
        });
        return Object.entries(count).map(([book_id, quantity]) => ({ book_id: Number(book_id), quantity }));
    }

    // Already object-based
    return cart.map(item => ({ book_id: Number(item.book_id), quantity: Number(item.quantity) || 0 })).filter(i => i.book_id > 0 && i.quantity > 0);
}

function getCartData() {
    const cartKey = getCartKey();
    const raw = localStorage.getItem(cartKey) || '[]';
    let cart;
    try {
        cart = JSON.parse(raw);
    } catch {
        cart = [];
    }
    const normalized = normalizeCart(cart);
    if (JSON.stringify(normalized) !== JSON.stringify(cart)) {
        localStorage.setItem(cartKey, JSON.stringify(normalized));
    }
    return normalized;
}

function saveCartData(cart) {
    const cartKey = getCartKey();
    localStorage.setItem(cartKey, JSON.stringify(cart));
    updateCartBadge();
}

function updateCartBadge() {
    const cart = getCartData();
    const badge = document.getElementById('cart-count');
    if (badge) {
        const total = cart.reduce((sum, item) => sum + (Number(item.quantity) || 0), 0);
        badge.innerText = total;
    }
}

function updateHeaderVisibility() {
    const token = localStorage.getItem('authToken');
    const role = (localStorage.getItem('authRole') || '').toLowerCase();

    const adminElements = document.querySelectorAll('.admin-only');
    const loggedInElements = document.querySelectorAll('.user-logged-in');
    const notLoggedInElements = document.querySelectorAll('.user-not-logged-in');

    if (token && role === 'admin') {
        adminElements.forEach(el => el.style.display = 'block');
        loggedInElements.forEach(el => el.style.display = 'block');
        notLoggedInElements.forEach(el => el.style.display = 'none');

        const username = token.split('-')[0];
        const usernameEl = document.getElementById('headerUsername');
        if (usernameEl) usernameEl.textContent = username;
    } else if (token && role === 'user') {
        adminElements.forEach(el => el.style.display = 'none');
        loggedInElements.forEach(el => el.style.display = 'block');
        notLoggedInElements.forEach(el => el.style.display = 'none');

        const username = token.split('-')[0];
        const usernameEl = document.getElementById('headerUsername');
        if (usernameEl) usernameEl.textContent = username;
    } else {
        adminElements.forEach(el => el.style.display = 'none');
        loggedInElements.forEach(el => el.style.display = 'none');
        notLoggedInElements.forEach(el => el.style.display = 'block');
    }
}

function logout() {
    // Transfer user cart to guest cart before logout
    const token = localStorage.getItem('authToken');
    if (token && token.includes('-')) {
        const username = token.split('-')[0];
        const userCartKey = `cart_${username}`;
        const userCart = JSON.parse(localStorage.getItem(userCartKey) || '[]');
        if (userCart.length > 0) {
            const guestCart = JSON.parse(localStorage.getItem('cart_guest') || '[]');
            const mergedCart = [...guestCart, ...userCart];
            localStorage.setItem('cart_guest', JSON.stringify(mergedCart));
            localStorage.removeItem(userCartKey);
        }
    }

    localStorage.removeItem('authToken');
    localStorage.removeItem('authRole');
    window.location.href = 'index.html';
}

// 1. Function to load book list from backend

function loadBooks() {
    console.log("📚 Loading books from backend...");
    
    fetch("http://localhost:4000/books")
        .then(res => {
            if (!res.ok) throw new Error("Cannot connect to backend on port 4000");
            return res.json();
        })
        .then(data => {
            let html = "";
            data.forEach(book => {
                const formattedPrice = Number(book.price).toLocaleString('vi-VN');

                html += `
                <div class="col-md-3 mb-4">
                  <div class="card p-3 h-100"> 
                    <div class="position-relative overflow-hidden" style="border-radius:15px;">
                       <img src="${book.image}" 
                            style="height:250px; width:100%; object-fit:cover;" 
                            class="card-img-top"
                            onerror="this.src='https://via.placeholder.com/200x250?text=No+Image'">
                    </div>

                    <div class="card-body px-0 pb-0 d-flex flex-column">
                      <h5 class="mt-3 fw-bold text-white text-truncate">${book.title}</h5>
                      <p class="text-warning fs-5 fw-bold">${formattedPrice} VND</p>
                      
                      <div class="mt-auto"> 
                        <div class="d-grid gap-2">
                          <button onclick="addToCart(${book.id})" class="btn btn-buy w-100">
                            Buy Now 🛒
                          </button>
                          
                          <button onclick="viewDetail(${book.id})" class="btn btn-outline-light">
   View Details
</button>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              `;
            });

            document.getElementById("book-list").innerHTML = html;
            console.log("✅ Book list displayed");
        })
        .catch(err => {
            console.error("❌ Error:", err);
            document.getElementById("book-list").innerHTML = `<p class='text-danger'>Error: Please run Node.js server.js on port 4000!</p>`;
        });
}

// 2. Detail view function (open modal)
let currentBookId = null;

// 3. Cart functions
function addToCart(id) {
    const cart = getCartData();
    const existing = cart.find(item => item.book_id === id);
    if (existing) {
        existing.quantity += 1;
    } else {
        cart.push({ book_id: id, quantity: 1 });
    }
    saveCartData(cart);
    console.log(`Added book ${id} to cart (key ${getCartKey()})`);
}

function setCartQuantity(bookId, quantity) {
    const cart = getCartData();
    const item = cart.find(i => i.book_id === bookId);
    if (!item) return;

    if (quantity <= 0) {
        const idx = cart.findIndex(i => i.book_id === bookId);
        if (idx !== -1) cart.splice(idx, 1);
    } else {
        item.quantity = quantity;
    }
    saveCartData(cart);
    if (typeof renderCart === 'function') renderCart();
}

function changeCartQuantity(bookId, delta) {
    const cart = getCartData();
    const item = cart.find(i => i.book_id === bookId);
    if (item) {
        const newQty = item.quantity + delta;
        if (newQty <= 0) {
            const idx = cart.findIndex(i => i.book_id === bookId);
            if (idx !== -1) cart.splice(idx, 1);
        } else {
            item.quantity = newQty;
        }
        saveCartData(cart);
        if (typeof renderCart === 'function') renderCart();
    }
}

function removeItemFromCart(bookId) {
    const cart = getCartData();
    const newCart = cart.filter(i => i.book_id !== bookId);
    saveCartData(newCart);
}



function viewDetail(id) {
    currentBookId = id; // store current book ID
    
    console.log("🔍 Viewing details for book ID:", id);

    // 1. Call API to get books data (or detail API if backend supports it)
    fetch(`http://localhost:4000/books`)
        .then(res => res.json())
        .then(data => {
            // 2. Find book record by ID
            const book = data.find(b => b.id === id);
            
            if (book) {
                // 3. Populate modal fields with selected book data
                document.getElementById('modalTitle').innerText = book.title;
                document.getElementById('modalImage').src = book.image;
                document.getElementById('modalPrice').innerText = Number(book.price).toLocaleString('vi-VN') + " VND";
                document.getElementById('modalDescription').innerText = book.description || "No detailed description is available for this book at the moment.";

                // 4. Activate Bootstrap 5 modal display
                const modalElement = document.getElementById('bookDetailModal');
                const myModal = new bootstrap.Modal(modalElement);
                myModal.show();
            }
        })
        .catch(err => console.error("❌ Error loading details:", err));
}

// Helper function: Add to cart from modal
function addToCartFromModal() {
    if (currentBookId) {
        addToCart(currentBookId); // call existing addToCart function
        
        // Close modal after adding to cart
        const modalElement = document.getElementById('bookDetailModal');
        const modalInstance = bootstrap.Modal.getInstance(modalElement);
        if (modalInstance) modalInstance.hide();
        
        alert("Added to cart!");
    }
}