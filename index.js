import express from "express";
import morgan from "morgan";
import axios from "axios";

const app = express();
const PORT = 3000;

app.use(morgan('dev'));

const sleep = (ms) => axios.get(`http://localhost:3001/sleep?ms=${ms}`);

app.get('/', async (req, res) => {
  sleep(5000).then(() => {
    console.log('5 secs after');
  });

  await sleep(3000);
  res.json({ message: 'Hello, World!' });
});

await app.listen(PORT);
console.log(`🚀 Server is running on http://localhost:${PORT}`);
