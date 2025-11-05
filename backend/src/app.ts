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

app.post("/create-order", async (req, res) => {
  try {
    const options = {
      amount: req.body.amount,
      currency: "INR",
      receipt: "receipt_" + Math.random().toString(36).substring(7), // if possible give receipt id has order id.
    };
    const order = await razorpay.orders.create(options);
    res.status(200).json(order);
  } catch (e) {
    res.status(500).json({ error: "Something went wrong" });
  }
});

app.post("/verify-payment", (req, res) => {
  try {
    const { razorpay_order_id, razorpay_payment_id, razorpay_signature } =
      req.body;
    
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
      
    console.log("Generated signature:", expectedSign);
    console.log("Received signature:", razorpay_signature);
    
    if (razorpay_signature === expectedSign) {
      res.status(200).json({ message: "Payment verified successfully" });
    } else {
      res.status(400).json({ 
        error: "Invalid payment signature",
        debug: {
          expected: expectedSign,
          received: razorpay_signature
        }
      });
    }
  } catch (e) {
    console.error("Payment verification error:", e);
    res.status(500).json({ error: "Something went wrong" });
  }
});

app.listen(3001, () => {
  console.log("server running on port 3001");
});
