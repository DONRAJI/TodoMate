import mongoose, { Schema, type Document } from 'mongoose';

// ── User ─────────────────────────────────────
export interface IUser extends Document {
    firebaseUid: string;
    email?: string;
    displayName?: string;
    photoURL?: string;
    createdAt: Date;
    updatedAt: Date;
}

const userSchema = new Schema<IUser>({
    firebaseUid: { type: String, required: true, unique: true },
    email: String,
    displayName: String,
    photoURL: String,
}, { timestamps: true });

export const User = mongoose.model<IUser>('User', userSchema);

// ── Task ─────────────────────────────────────
export interface ITask extends Document {
    userId: string;
    clientId?: string;
    title: string;
    description: string;
    status: string;
    priority: string;
    dueDate?: string;
    dueTime?: string;
    tags: string;
    completedAt?: Date;
    repeat: string;
    repeatSourceId?: string;
    deletedAt?: Date;
    createdAt: Date;
    updatedAt: Date;
}

const taskSchema = new Schema<ITask>({
    userId: { type: String, required: true, index: true },
    clientId: { type: String, index: true },
    title: { type: String, required: true },
    description: { type: String, default: '' },
    status: { type: String, default: 'todo' },
    priority: { type: String, default: 'medium' },
    dueDate: String,
    dueTime: String,
    tags: { type: String, default: '[]' },
    completedAt: Date,
    repeat: { type: String, default: 'none' },
    repeatSourceId: String,
    deletedAt: Date,
}, { timestamps: true });

taskSchema.index({ userId: 1, updatedAt: -1 });
taskSchema.index({ userId: 1, dueDate: 1 });

export const Task = mongoose.model<ITask>('Task', taskSchema);

// ── Event ────────────────────────────────────
export interface IEvent extends Document {
    userId: string;
    clientId?: string;
    title: string;
    description: string;
    startDate: string;
    startTime?: string;
    endDate?: string;
    endTime?: string;
    location?: string;
    repeat: string;
    color: string;
    deletedAt?: Date;
    createdAt: Date;
    updatedAt: Date;
}

const eventSchema = new Schema<IEvent>({
    userId: { type: String, required: true, index: true },
    clientId: { type: String, index: true },
    title: { type: String, required: true },
    description: { type: String, default: '' },
    startDate: { type: String, required: true },
    startTime: String,
    endDate: String,
    endTime: String,
    location: String,
    repeat: { type: String, default: 'none' },
    color: { type: String, default: '#6366f1' },
    deletedAt: Date,
}, { timestamps: true });

eventSchema.index({ userId: 1, startDate: 1 });
eventSchema.index({ userId: 1, updatedAt: -1 });

export const Event = mongoose.model<IEvent>('Event', eventSchema);

// ── Memo ─────────────────────────────────────
export interface IMemo extends Document {
    userId: string;
    clientId?: string;
    title: string;
    content: string;
    tags: string;
    pinned: boolean;
    deletedAt?: Date;
    createdAt: Date;
    updatedAt: Date;
}

const memoSchema = new Schema<IMemo>({
    userId: { type: String, required: true, index: true },
    clientId: { type: String, index: true },
    title: { type: String, required: true },
    content: { type: String, default: '' },
    tags: { type: String, default: '[]' },
    pinned: { type: Boolean, default: false },
    deletedAt: Date,
}, { timestamps: true });

memoSchema.index({ userId: 1, updatedAt: -1 });

export const Memo = mongoose.model<IMemo>('Memo', memoSchema);

// ── Reminder ─────────────────────────────────
export interface IReminder extends Document {
    userId: string;
    clientId?: string;
    title: string;
    datetime: string;
    linkedEntityId?: string;
    linkedEntityType?: string;
    dismissed: boolean;
    deletedAt?: Date;
    createdAt: Date;
    updatedAt: Date;
}

const reminderSchema = new Schema<IReminder>({
    userId: { type: String, required: true, index: true },
    clientId: { type: String, index: true },
    title: { type: String, required: true },
    datetime: { type: String, required: true },
    linkedEntityId: String,
    linkedEntityType: String,
    dismissed: { type: Boolean, default: false },
    deletedAt: Date,
}, { timestamps: true });

reminderSchema.index({ userId: 1, datetime: 1 });

export const Reminder = mongoose.model<IReminder>('Reminder', reminderSchema);

// ── Device ───────────────────────────────────
export interface IDevice extends Document {
    userId: string;
    token: string;
    platform: string;
    createdAt: Date;
    updatedAt: Date;
}

const deviceSchema = new Schema<IDevice>({
    userId: { type: String, required: true, index: true },
    token: { type: String, required: true, unique: true },
    platform: { type: String, required: true },
}, { timestamps: true });

export const Device = mongoose.model<IDevice>('Device', deviceSchema);

// ── Preference ───────────────────────────────
export interface IPreference extends Document {
    userId: string;
    theme: string;
    language: string;
    defaultView: string;
    notificationsEnabled: boolean;
    quickInputDefaultType: string;
    weekStartsOn: number;
    updatedAt: Date;
}

const preferenceSchema = new Schema<IPreference>({
    userId: { type: String, required: true, unique: true },
    theme: { type: String, default: 'dark' },
    language: { type: String, default: 'ko' },
    defaultView: { type: String, default: 'home' },
    notificationsEnabled: { type: Boolean, default: true },
    quickInputDefaultType: { type: String, default: 'task' },
    weekStartsOn: { type: Number, default: 1 },
}, { timestamps: true });

export const Preference = mongoose.model<IPreference>('Preference', preferenceSchema);
