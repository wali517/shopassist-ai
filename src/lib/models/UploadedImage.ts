import mongoose, { Schema, Document, Model } from 'mongoose';

export interface IUploadedImage extends Document {
  _id: mongoose.Types.ObjectId;
  data: Buffer;
  contentType: string;
  filename: string;
  size: number;
  createdAt: Date;
}

const UploadedImageSchema = new Schema<IUploadedImage>(
  {
    data: { type: Buffer, required: true },
    contentType: { type: String, required: true },
    filename: { type: String, default: 'image.jpg' },
    size: { type: Number, required: true },
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

const UploadedImage: Model<IUploadedImage> =
  mongoose.models.UploadedImage || mongoose.model<IUploadedImage>('UploadedImage', UploadedImageSchema);
export default UploadedImage;
