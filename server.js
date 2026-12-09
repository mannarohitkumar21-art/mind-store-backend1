
const express = require("express");

const app = express();
app.use(express.json());

app.get("/", (req, res) => {
  res.json({
    success: true,
    message: "Mind Store Backend is Running!"
  });
});

app.get("/health", (req, res) => {
  res.json({
    status: "OK",
    service: "Mind Store Backend"
  });
});

// Create Cashfree Payment Order
app.post("/create-order", async (req, res) => {
  try {
    const clientId = process.env.CASHFREE_CLIENT_ID;
    const clientSecret = process.env.CASHFREE_CLIENT_SECRET;

    if (!clientId || !clientSecret) {
      return res.status(500).json({
        success: false,
        message: "Cashfree API keys are missing."
      });
    }

    const { amount, customer_id, customer_phone } = req.body;

    if (
      typeof amount !== "number" ||
      !Number.isFinite(amount) ||
      amount < 1 ||
      amount > 100000 ||
      !Number.isInteger(amount * 100) ||
      !/^[a-zA-Z0-9_-]{3,50}$/.test(customer_id || "") ||
      !/^[6-9][0-9]{9}$/.test(customer_phone || "")
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid payment details."
      });
    }

    const orderId = "MS_" + Date.now();

    const response = await fetch(
      "https://sandbox.cashfree.com/pg/orders",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-client-id": clientId,
          "x-client-secret": clientSecret,
          "x-api-version": "2025-01-01"
        },
        body: JSON.stringify({
          order_id: orderId,
          order_amount: amount,
          order_currency: "INR",
          customer_details: {
            customer_id: customer_id,
            customer_phone: customer_phone
          }
        })
      }
    );

    const data = await response.json();

    if (!response.ok) {
      console.error("Cashfree error:", data);

      return res.status(response.status).json({
        success: false,
        message: "Cashfree could not create the order."
      });
    }

    return res.json({
      success: true,
      order_id: data.order_id,
      payment_session_id: data.payment_session_id,
      order_status: data.order_status
    });

  } catch (error) {
    console.error("Create order error:", error);

    return res.status(500).json({
      success: false,
      message: "Internal server error."
    });
  }
});

const PORT = process.env.PORT || 3000;

app.listen(PORT, () => {
  console.log("Mind Store Backend running on port " + PORT);
});
