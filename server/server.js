const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
const cookieParser = require('cookie-parser');
require('dotenv').config();

const app = express();
const PORT = process.env.PORT || 5000; 
const otpRoutes = require('./routes/otp-routes')
const authRouter = require('./routes/auth-routes');

const allowedOrigins = [
  process.env.CLIENT_ORIGIN || 'http://localhost:5173',
  'http://localhost:3000',
];

app.use(cors({
  origin: function (origin, callback) {
    // Allow requests with no origin (like mobile apps, curl)
    if (!origin) return callback(null, true);
    if (allowedOrigins.includes(origin)) return callback(null, true);
    return callback(new Error('Not allowed by CORS'));
  },
  credentials: true,
  methods: ['GET','POST','PUT','PATCH','DELETE','OPTIONS'],
  allowedHeaders: ['Content-Type','Authorization'],
}));

app.options('*', cors({
  origin: allowedOrigins,
  credentials: true,
  methods: ['GET','POST','PUT','PATCH','DELETE','OPTIONS'],
  allowedHeaders: ['Content-Type','Authorization'],
}));

//const aiRoutes = require("./routes/ai_routes");
const Prompt = require('./models/Prompt'); // Ensure this path is correct

// Middleware setup
app.use(cookieParser());
app.use(express.json());

// Route handlers
app.use('/api/auth', authRouter);
app.use('/api/otp',otpRoutes);
const mongoUri = process.env.MONGO_URI || process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/ai-nexgent';
if (!process.env.MONGO_URI && !process.env.MONGODB_URI) {
  console.warn('MONGO_URI not set. Falling back to local MongoDB at mongodb://127.0.0.1:27017/ai-nexgent');
}

mongoose
  .connect(mongoUri)
  .then(() => {
    console.log('MongoDB connected');
  })
  .catch((err) => {
    console.error('MongoDB connection error:', err);
  });
app.post("/user/storeMongoDb", async (req, res) => {
    try {
        console.log("Received request body:", req.body);
        const { prompt } = req.body;

        if (!prompt) {
            return res.status(400).json({ error: "Prompt is required." });
        }

        const newPrompt = await Prompt.create({ prompt });
        
        console.log("Successfully stored:", newPrompt);
        
        res.status(201).json({ 
            message: "Prompt stored successfully!", 
            data: newPrompt 
        });

    } catch (error) {
        console.error("Error storing prompt to MongoDB:", error);
        res.status(500).json({ 
            error: "Failed to store prompt.",
            details: error.message
        });
    }
});
app.get("/user/storeMongoDb", async (req, res) => {
    try {
        const allPrompts = await Prompt.find({});
        if (allPrompts.length === 0) {
            return res.status(404).json({ message: "No prompts found." });
        }
        res.status(200).json({ 
            message: "Prompts fetched successfully!", 
            data: allPrompts 
        });

    } catch (error) {
        console.error("Error fetching prompts from MongoDB:", error);
        res.status(500).json({ 
            error: "Failed to fetch prompts.",
            details: error.message
        });
    }
});

app.listen(PORT, () => {
    console.log(`Server running on port ${PORT}`);
});