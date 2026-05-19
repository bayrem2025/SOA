const grpc = require('@grpc/grpc-js');
const { getDb } = require('../db/database');

async function GetNotificationsByPatient(call, callback) {
  const { patient_id } = call.request;

  try {
    const db = getDb();
    const notifications = await db.notifications.find({
      selector: {
        patient_id: { $eq: patient_id }
      }
    }).exec();

    callback(null, {
      notifications: notifications.map(n => ({
        id: n.id,
        patient_id: n.patient_id,
        type: n.type,
        message: n.message,
        appointment_id: n.appointment_id,
        read: n.read,
        created_at: n.created_at
      }))
    });
  } catch (err) {
    callback({
      code: grpc.status.INTERNAL,
      message: `Failed to get notifications: ${err.message}`
    });
  }
}

async function MarkAsRead(call, callback) {
  const { id } = call.request;

  try {
    const db = getDb();
    const notification = await db.notifications.findOne({
      selector: { id: { $eq: id } }
    }).exec();

    if (!notification) {
      callback({
        code: grpc.status.NOT_FOUND,
        message: `Notification with id ${id} not found`
      });
      return;
    }

    await notification.incrementalPatch({ read: true });

    const updated = await db.notifications.findOne({
      selector: { id: { $eq: id } }
    }).exec();

    callback(null, {
      id: updated.id,
      patient_id: updated.patient_id,
      type: updated.type,
      message: updated.message,
      appointment_id: updated.appointment_id,
      read: updated.read,
      created_at: updated.created_at
    });
  } catch (err) {
    callback({
      code: grpc.status.INTERNAL,
      message: `Failed to mark notification as read: ${err.message}`
    });
  }
}

module.exports = { GetNotificationsByPatient, MarkAsRead };
