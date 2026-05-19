const express = require('express');
const router = express.Router();
const notificationClient = require('../grpc/notificationClient');

router.get('/patients/:patientId/notifications', (req, res) => {
  notificationClient.GetNotificationsByPatient({ patient_id: req.params.patientId }, (err, response) => {
    if (err) {
      return res.status(500).json({ error: err.details || err.message });
    }
    res.json(response);
  });
});

router.put('/notifications/:id/read', (req, res) => {
  notificationClient.MarkAsRead({ id: req.params.id }, (err, response) => {
    if (err) {
      return res.status(err.code === 5 ? 404 : 500).json({ error: err.details || err.message });
    }
    res.json(response);
  });
});

module.exports = router;
