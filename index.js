require("dotenv").config();

const express = require("express");
const cors = require("cors");
const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");

const app = express();
const port = process.env.port || 9876;

app.use(cors());
app.use(express.json());

// mongoose.connect(
//     "mongodb://localhost:27017/expense_tracker"  //if not there than will create the databcase on its own
// ).then(() => {
//     console.log("MongoDB connected");
// }).catch((err) => {
//     console.log("Mongo error ", err);
// })

mongoose.connect(
    process.env.MONGO_URI  //if not there than will create the databcase on its own
).then(() => {
    console.log("MongoDB connected");
}).catch((err) => {
    console.log("Mongo error ", err);
})


const UserSchema = new mongoose.Schema({
    userName: String,
    password: String,
});

const User = mongoose.model("User", UserSchema);

const TestSchema = new mongoose.Schema({ 
    name: String
});

const Test = mongoose.model("Test", TestSchema);  //schema -> model converts to table(collection) tests

const TaskSchema = new mongoose.Schema({
    title: String,
    userId: mongoose.Schema.Types.ObjectId
});

const Task = mongoose.model("Task", TaskSchema);

const ExpenseSchema = new mongoose.Schema({
    title: String,
    amount: Number,
    userId: mongoose.Schema.Types.ObjectId,
    createdAt: {
        type: Date,
        default: Date.now
    }
});

const Expense = mongoose.model("Expense", ExpenseSchema);

const authMiddleware = (req, res, next) => {
    const authHeader = req.headers.authorization;

    if(!authHeader)
    {
        return res.status(401).json({ message: "No token provided" });
    }

    const token = authHeader.split(" ")[1];

    try
    {
        const decoded = jwt.verify(token, process.env.JWT_SECRET);
        req.userId = decoded.userId;
        next();
    }
    catch(err)
    {
        return res.status(401).json({ message : "Invalid token" });
    }
}

//protected route 
app.get("/profile", authMiddleware , async (req, res) => {
    const user = await User.findById(req.userId);

    res.json({
        username: user.userName,
        id: user._id
    });
});


app.post("/tasks", authMiddleware, async (req, res) => {
    const { title } = req.body;

    const task = await Task.create({
        title: title,
        userId: req.userId
    });

    res.json(task);
});

app.get("/tasks", authMiddleware, async (req, res) => {
    const tasks = await Task.find({ userId: req.userId });
    res.json(tasks);
});

app.delete("/tasks/:id", authMiddleware, async (req, res) => {
    const { id } = req.params;

    await Task.deleteOne({
        _id: id,
        userId: req.userId
    });

    res.json({ message: "Task deleted" });
});

app.put("/tasks/:id", authMiddleware, async (req, res) => {
    const {title} = req.body;

    const task = await Task.findOneAndUpdate(
        { _id: req.params.id, userId: req.userId },
        { title: title },
        { new: true }
    );

    res.json(task);
})

app.post("/expenses", authMiddleware, async(req, res) => {
    const { title, amount } = req.body;

    if(!title || !amount)
    {
        return res.status(400).json({ message: "Missing fields" });
    }

    const expense = await Expense.create({
        title: title,
        amount: amount,
        userId: req.userId
    });

    res.json(expense);
});

app.get("/expenses", authMiddleware, async (req, res) => {
    const expenses = await Expense.find({ userId: req.userId });
    res.json(expenses);
});

app.delete("/expenses/:id", authMiddleware, async (req, res) => {
    await Expense.deleteOne({
        _id: req.params.id,
        userId: req.userId
    });

    res.json({ message: "Expense deleted" });
});

app.put("/expenses/:id", authMiddleware, async (req, res) => {
    const {title, amount} = req.body;

    const expense = await Expense.findOneAndUpdate(
        { _id: req.params.id, userId: req.userId },
        { title, amount },
        { new: true }
    );

    res.json(expense);
});

app.get("/expenses/total", authMiddleware, async (req, res) => {
    const expenses = await Expense.find({ userId: req.userId });

    const total = expenses.reduce((sum, e) => sum + e.amount, 0);

    res.json({total});
});

//saving data - returns json
app.get("/add", async (req, res) => {
    const doc = await Test.create({name : "Arjit"});
    res.json(doc);
});

//reading data - returns array
app.get("/all", async (req, res) => {
    const docs = await Test.find();
    res.json(docs);
});

app.post("/signup", async (req, res) => {

    // console.log(req.body);

    const {username, password} = req.body;

    if(!username || !password)
    {
        return res.status(400).json({ message: "Missing Fields"} );
    }

    const hashPassword = await bcrypt.hash(password, 10);

    const user = await User.create({
        userName: username,
        password: hashPassword,
    });

    // res.json(user);
    res.json({ message: "User created" });
});


//during login - autheentication done comparing it with username and password.
//after login - authorization no need to compare through name and password again and again as chances of leak so use token to see whose user's requests
//http - is stateless forgets which user is oce logged in next query need to again tell which user is
//password - adhar card. token - wristband

app.post("/login", async (req, res)=>{    
    const {username, password} = req.body;

    const user = await User.findOne({ userName: username });

    if(!user)
    {
        return res.status(400).json({message : "User not found"});
    }

    const isMatch = await bcrypt.compare(password, user.password);

    if(!isMatch)
    {
        return res.status(400).json({message : "Wrong password"});
    }

    const token = jwt.sign(
        { userId: user._id },
        process.env.JWT_SECRET
    );

    res.json({ token });
});



// app.get("/ping", (req, res) => {
//     res.json({ message: "hello" });
// });

app.listen(port, () => { 
    console.log("Backend running on port:" + port);
});
