# Razorpay Integration Guide: Node.js Backend + React Frontend

This guide explains how to integrate Razorpay payment gateway with a Node.js backend and React frontend.

## Table of Contents
- [Prerequisites](#prerequisites)
- [Backend Setup (Node.js)](#backend-setup-nodejs)
- [Frontend Setup (React)](#frontend-setup-react)
- [Environment Configuration](#environment-configuration)
- [API Endpoints](#api-endpoints)
- [Payment Flow](#payment-flow)
- [Testing](#testing)
- [Troubleshooting](#troubleshooting)

## Prerequisites

Before starting, make sure you have:
- Node.js installed (v14 or higher)
- A Razorpay account with API keys
- Basic knowledge of React and Node.js

## Backend Setup (Node.js)

### 1. Install Required Dependencies

```bash
npm install razorpay express cors dotenv crypto
npm install -D @types/node typescript ts-node nodemon
```

### 2. Project Structure

```
backend/
├── src/
│   └── app.ts
├── package.json
├── tsconfig.json
└── .env
```

### 3. Backend Implementation (`src/app.ts`)

```typescript
import Razorpay from "razorpay";
import dotenv from "dotenv";
import express from "express";
import cors from "cors";
import crypto from "crypto";

dotenv.config();

const app = express();

app.use(cors());
app.use(express.json());

const RAZORPAY_KEY_ID = process.env.RAZORPAY_ID;
const RAZORPAY_KEY_SECRET = process.env.RAZORPAY_KEY_SECRET;

const razorpay = new Razorpay({
  key_id: RAZORPAY_KEY_ID,
  key_secret: RAZORPAY_KEY_SECRET,
});

// Create Order Endpoint
app.post("/create-order", async (req, res) => {
  try {
    const options = {
      amount: req.body.amount, // Amount in paise (₹10 = 1000 paise)
      currency: "INR",
      receipt: "receipt_" + Math.random().toString(36).substring(7),
    };
    const order = await razorpay.orders.create(options);
    res.status(200).json(order);
  } catch (e) {
    console.error("Order creation error:", e);
    res.status(500).json({ error: "Something went wrong" });
  }
});

// Verify Payment Endpoint
app.post("/verify-payment", (req, res) => {
  try {
    const { razorpay_order_id, razorpay_payment_id, razorpay_signature } = req.body;
    
    // Validate required fields
    if (!razorpay_order_id || !razorpay_payment_id || !razorpay_signature) {
      return res.status(400).json({ 
        error: "Missing required fields: razorpay_order_id, razorpay_payment_id, razorpay_signature" 
      });
    }

    // Check if key secret is available
    if (!RAZORPAY_KEY_SECRET) {
      return res.status(500).json({ error: "Razorpay key secret not configured" });
    }

    const sign = razorpay_order_id + "|" + razorpay_payment_id;
    const expectedSign = crypto
      .createHmac("sha256", RAZORPAY_KEY_SECRET)
      .update(sign.toString())
      .digest("hex");
      
    if (razorpay_signature === expectedSign) {
      res.status(200).json({ message: "Payment verified successfully" });
    } else {
      res.status(400).json({ 
        error: "Invalid payment signature"
      });
    }
  } catch (e) {
    console.error("Payment verification error:", e);
    res.status(500).json({ error: "Something went wrong" });
  }
});

app.listen(3001, () => {
  console.log("Server running on port 3001");
});
```

## Frontend Setup (React)

### 1. Install Razorpay SDK

```bash
npm install razorpay
```

### 2. Add Razorpay Script to HTML

Add this script tag to your `public/index.html`:

```html
<script src="https://checkout.razorpay.com/v1/checkout.js"></script>
```

### 3. Payment Button Component (`src/components/PaymentButton.tsx`)

```typescript
import React from 'react';

interface PaymentButtonProps {
  amount: number;
  onSuccess?: (response: any) => void;
  onError?: (error: any) => void;
}

const PaymentButton: React.FC<PaymentButtonProps> = ({ 
  amount, 
  onSuccess, 
  onError 
}) => {
  const handlePayment = async () => {
    try {
      // Step 1: Create order on backend
      const orderResponse = await fetch('http://localhost:3001/create-order', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          amount: amount * 100, // Convert to paise
        }),
      });

      const order = await orderResponse.json();

      // Step 2: Configure Razorpay options
      const options = {
        key: 'your_razorpay_key_id', // Your Razorpay Key ID
        amount: order.amount,
        currency: order.currency,
        name: 'Your Company Name',
        description: 'Payment for your service',
        order_id: order.id,
        handler: async (response: any) => {
          // Step 3: Verify payment on backend
          try {
            const verifyResponse = await fetch('http://localhost:3001/verify-payment', {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json',
              },
              body: JSON.stringify({
                razorpay_order_id: response.razorpay_order_id,
                razorpay_payment_id: response.razorpay_payment_id,
                razorpay_signature: response.razorpay_signature,
              }),
            });

            const verifyData = await verifyResponse.json();

            if (verifyResponse.ok) {
              console.log('Payment verified successfully');
              onSuccess?.(response);
            } else {
              console.error('Payment verification failed:', verifyData.error);
              onError?.(verifyData.error);
            }
          } catch (error) {
            console.error('Payment verification error:', error);
            onError?.(error);
          }
        },
        prefill: {
          name: 'Customer Name',
          email: 'customer@example.com',
          contact: '9999999999',
        },
        theme: {
          color: '#3399cc',
        },
      };

      // Step 4: Open Razorpay checkout
      const rzp = new (window as any).Razorpay(options);
      rzp.open();
    } catch (error) {
      console.error('Payment initiation error:', error);
      onError?.(error);
    }
  };

  return (
    <button 
      onClick={handlePayment}
      className="bg-blue-500 hover:bg-blue-700 text-white font-bold py-2 px-4 rounded"
    >
      Pay ₹{amount}
    </button>
  );
};

export default PaymentButton;
```

### 4. Using the Payment Button in Your App

```typescript
import React from 'react';
import PaymentButton from './components/PaymentButton';

function App() {
  const handlePaymentSuccess = (response: any) => {
    alert('Payment successful!');
    console.log('Payment response:', response);
  };

  const handlePaymentError = (error: any) => {
    alert('Payment failed!');
    console.error('Payment error:', error);
  };

  return (
    <div className="App">
      <h1>Razorpay Integration Demo</h1>
      <PaymentButton 
        amount={100} // ₹100
        onSuccess={handlePaymentSuccess}
        onError={handlePaymentError}
      />
    </div>
  );
}

export default App;
```

## Environment Configuration

### Backend `.env` file

Create a `.env` file in your backend directory:

```env
RAZORPAY_ID=your_razorpay_key_id
RAZORPAY_KEY_SECRET=your_razorpay_key_secret
```

### Frontend Environment Variables

For production, store your Razorpay Key ID in environment variables:

```env
REACT_APP_RAZORPAY_KEY_ID=your_razorpay_key_id
```

## API Endpoints

### 1. Create Order - `POST /create-order`

**Request Body:**
```json
{
  "amount": 10000
}
```

**Response:**
```json
{
  "id": "order_123456789",
  "amount": 10000,
  "currency": "INR",
  "receipt": "receipt_abc123"
}
```

### 2. Verify Payment - `POST /verify-payment`

**Request Body:**
```json
{
  "razorpay_order_id": "order_123456789",
  "razorpay_payment_id": "pay_123456789",
  "razorpay_signature": "generated_signature"
}
```

**Response:**
```json
{
  "message": "Payment verified successfully"
}
```

## Payment Flow

1. **User clicks Pay button** → Frontend calls `/create-order`
2. **Backend creates order** → Returns order details
3. **Frontend opens Razorpay checkout** → User completes payment
4. **Razorpay calls success handler** → Frontend calls `/verify-payment`
5. **Backend verifies signature** → Confirms payment authenticity
6. **Success/Error handling** → Update UI accordingly

## Testing

### Test Cards (for development)

- **Card Number:** 4111 1111 1111 1111
- **Expiry:** Any future date
- **CVV:** Any 3 digits
- **Name:** Any name

### Test UPI ID

- **UPI ID:** success@razorpay

## Troubleshooting

### Common Issues

1. **400 Bad Request on verify-payment**
   - Check if all required fields are being sent
   - Verify environment variables are set correctly
   - Ensure RAZORPAY_KEY_SECRET is being used (not RAZORPAY_KEY)

2. **CORS Errors**
   - Make sure CORS is enabled on backend
   - Check if frontend URL is whitelisted

3. **Payment Gateway Not Opening**
   - Verify Razorpay script is loaded
   - Check browser console for JavaScript errors
   - Ensure Key ID is correct

4. **Signature Verification Failing**
   - Double-check the signature generation logic
   - Ensure the same key secret is used for verification
   - Verify the order ID and payment ID are correct

### Debug Tips

- Enable console logging in both frontend and backend
- Use Razorpay's test mode for development
- Check network tab for API call details
- Verify webhook configurations if using webhooks

## Security Best Practices

1. **Never expose Key Secret** on the frontend
2. **Always verify payments** on the backend
3. **Use HTTPS** in production
4. **Validate all inputs** before processing
5. **Implement rate limiting** to prevent abuse
6. **Store sensitive data** securely

## Production Deployment

1. Switch to live Razorpay keys
2. Enable webhooks for better reliability
3. Implement proper error logging
4. Add monitoring and alerts
5. Use environment variables for all configurations

---

## Additional Resources

- [Razorpay Documentation](https://razorpay.com/docs/)
- [Razorpay Node.js SDK](https://github.com/razorpay/razorpay-node)
- [Razorpay Payment Gateway Integration](https://razorpay.com/docs/payments/payment-gateway/)

---

*This integration follows Razorpay's recommended practices for secure payment processing.*
