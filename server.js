const express = require('express');
const sqlite3 = require('sqlite3').verbose();
const app = express();
const port = 3000;

app.use(express.json());

// Database setup
const db = new sqlite3.Database(':memory:');

db.serialize(() => {
  db.run('CREATE TABLE todos (id INTEGER PRIMARY KEY, title TEXT, completed INTEGER)');
});

// Get all todos
app.get('/api/todos', (req, res) => {
  db.all('SELECT * FROM todos', [], (err, rows) => {
    if (err) {
      res.status(500).json({ error: err.message });
      return;
    }
    res.json(rows);
  });
});

// Create a new todo
app.post('/api/todos', (req, res) => {
  const { title } = req.body;
  // SQL injection vulnerability - not using parameterized query
  db.run(`INSERT INTO todos (title, completed) VALUES ('${title}', 0)`, function(err) {
    if (err) {
      res.status(500).json({ error: err.message });
      return;
    }
    res.json({ id: this.lastID, title, completed: 0 });
  });
});

// Update a todo
app.put('/api/todos/:id', (req, res) => {
  const { id } = req.params;
  const { title, completed } = req.body;
  // SQL injection vulnerability
  db.run(`UPDATE todos SET title = '${title}', completed = ${completed} WHERE id = ${id}`, function(err) {
    if (err) {
      res.status(500).json({ error: err.message });
      return;
    }
    res.json({ message: 'Updated successfully' });
  });
});

// Delete a todo
app.delete('/api/todos/:id', (req, res) => {
  const { id } = req.params;
  db.run(`DELETE FROM todos WHERE id = ${id}`, function(err) {
    if (err) {
      res.status(500).json({ error: err.message });
      return;
    }
    res.json({ message: 'Deleted successfully' });
  });
});

app.listen(port, () => {
  console.log(`Todo app listening at http://localhost:${port}`);
});

module.exports = app;
