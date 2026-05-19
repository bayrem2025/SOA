const express = require('express');
const router = express.Router();
const patientClient = require('../grpc/patientClient');

router.post('/', (req, res) => {
  patientClient.CreatePatient(req.body, (err, response) => {
    if (err) {
      return res.status(err.code === 6 ? 409 : 400).json({ error: err.details || err.message });
    }
    res.status(201).json(response);
  });
});

router.get('/', (req, res) => {
  const { limit, offset } = req.query;
  patientClient.ListPatients({ limit: parseInt(limit) || 50, offset: parseInt(offset) || 0 }, (err, response) => {
    if (err) {
      return res.status(500).json({ error: err.details || err.message });
    }
    res.json(response);
  });
});

router.get('/:id', (req, res) => {
  patientClient.GetPatient({ id: req.params.id }, (err, response) => {
    if (err) {
      return res.status(err.code === 5 ? 404 : 500).json({ error: err.details || err.message });
    }
    res.json(response);
  });
});

router.put('/:id', (req, res) => {
  const { first_name, last_name, phone } = req.body;
  patientClient.UpdatePatient({ id: req.params.id, first_name, last_name, phone }, (err, response) => {
    if (err) {
      return res.status(err.code === 5 ? 404 : 500).json({ error: err.details || err.message });
    }
    res.json(response);
  });
});

router.delete('/:id', (req, res) => {
  patientClient.DeletePatient({ id: req.params.id }, (err, response) => {
    if (err) {
      return res.status(err.code === 5 ? 404 : 500).json({ error: err.details || err.message });
    }
    res.json(response);
  });
});

module.exports = router;
