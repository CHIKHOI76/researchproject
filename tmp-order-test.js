(async () => {
  try {
    const loginResp = await fetch('http://localhost:4000/api/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: 'user', password: 'user123' })
    });
    const loginData = await loginResp.json();
    console.log('login', loginResp.status, loginData);
    if (!loginData.token) return;

    const orderPayload = {
      items: [{ book_id: 1, quantity: 1 }, { book_id: 2, quantity: 1 }, { book_id: 3, quantity: 1 }],
      total_price: 34.1,
      shipping_address: 'tphcm'
    };
    const orderResp = await fetch('http://localhost:4000/api/orders', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': 'Bearer ' + loginData.token
      },
      body: JSON.stringify(orderPayload)
    });
    const orderData = await orderResp.json();
    console.log('order', orderResp.status, orderData);
  } catch (err) {
    console.error(err);
  }
})();