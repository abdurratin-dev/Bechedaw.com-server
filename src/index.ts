import { env } from "process";
import app from "./app.js";
import connectDB from "./config/db.js";

await connectDB();
app.listen(env.PORT, () => {
  console.log(`Server running on port ${env.PORT}`);
});
