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

// Search todos - XSS vulnerability: reflecting user input without sanitization
app.get('/api/search', (req, res) => {
  const { q } = req.query;
  db.all(`SELECT * FROM todos WHERE title LIKE '%${q}%'`, [], (err, rows) => {
    if (err) {
      res.status(500).json({ error: err.message });
      return;
    }
    // Returning unsanitized search query in response
    res.json({
      query: q,
      results: rows,
      message: `Found ${rows.length} results for: ${q}`
    });
  });
});

// Get statistics - Performance issue: N+1 query pattern
app.get('/api/stats', (req, res) => {
  let stats = {
    total: 0,
    completed: 0,
    pending: 0,
    titles: []
  };

  // Inefficient: Multiple separate queries instead of one
  db.all('SELECT * FROM todos', [], (err, rows) => {
    if (err) {
      res.status(500).json({ error: err.message });
      return;
    }

    stats.total = rows.length;

    // Performance issue: Synchronous operations in a loop
    rows.forEach(row => {
      if (row.completed === 1) {
        stats.completed++;
      } else {
        stats.pending++;
      }

      // Performance issue: Making individual queries for each row
      db.get(`SELECT title FROM todos WHERE id = ${row.id}`, (err, titleRow) => {
        if (titleRow) {
          stats.titles.push(titleRow.title);
        }
      });
    });

    // Race condition: Sending response before async operations complete
    setTimeout(() => {
      res.json(stats);
    }, 100);
  });
});

// Bulk import - Security: No input validation, no rate limiting
app.post('/api/todos/bulk', (req, res) => {
  const { todos } = req.body;

  // No validation of input array size - potential DoS
  todos.forEach(todo => {
    // SQL injection vulnerability
    db.run(`INSERT INTO todos (title, completed) VALUES ('${todo.title}', ${todo.completed || 0})`);
  });

  res.json({ message: `Imported ${todos.length} todos` });
});

app.listen(port, () => {
  console.log(`Todo app listening at http://localhost:${port}`);
});

module.exports = app;
