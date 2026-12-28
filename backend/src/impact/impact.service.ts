import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { Booking, BookingDocument } from '../bookings/schemas/booking.schema';
import { BookingStatus } from '../common/enums/booking-status.enum';

@Injectable()
export class ImpactService {
  constructor(
    @InjectModel(Booking.name) private readonly bookingModel: Model<BookingDocument>,
  ) {}

  /**
   * Computes SDG 3.8 impact metrics directly in MongoDB via an aggregation pipeline (A4):
   * - Overall completion rate (%)
   * - Average patient wait time from scheduled slot to check-in (minutes)
   * - Breakdown per clinic using $lookup
   * - Breakdown by booking status
   */
  async getSummary() {
    const [result] = await this.bookingModel
      .aggregate([
        {
          $facet: {
            overall: [
              {
                $group: {
                  _id: null,
                  totalBookings: { $sum: 1 },
                  completedBookings: {
                    $sum: { $cond: [{ $eq: ['$status', BookingStatus.COMPLETED] }, 1, 0] },
                  },
                  checkedInBookings: {
                    $sum: { $cond: [{ $eq: ['$status', BookingStatus.CHECKED_IN] }, 1, 0] },
                  },
                  activeBooked: {
                    $sum: { $cond: [{ $eq: ['$status', BookingStatus.BOOKED] }, 1, 0] },
                  },
                  cancelledBookings: {
                    $sum: { $cond: [{ $eq: ['$status', BookingStatus.CANCELLED] }, 1, 0] },
                  },
                  noShowBookings: {
                    $sum: { $cond: [{ $eq: ['$status', BookingStatus.NO_SHOW] }, 1, 0] },
                  },
                  avgWaitTimeMinutes: { $avg: '$waitTimeMinutes' },
                },
              },
            ],
            byStatus: [
              { $group: { _id: '$status', count: { $sum: 1 } } },
              { $project: { _id: 0, status: '$_id', count: 1 } },
              { $sort: { count: -1 } },
            ],
            byClinic: [
              {
                $group: {
                  _id: '$clinicId',
                  totalBookings: { $sum: 1 },
                  completedBookings: {
                    $sum: { $cond: [{ $eq: ['$status', BookingStatus.COMPLETED] }, 1, 0] },
                  },
                  cancelledBookings: {
                    $sum: { $cond: [{ $eq: ['$status', BookingStatus.CANCELLED] }, 1, 0] },
                  },
                  avgWaitTimeMinutes: { $avg: '$waitTimeMinutes' },
                },
              },
              {
                $lookup: {
                  from: 'clinics',
                  localField: '_id',
                  foreignField: '_id',
                  as: 'clinic',
                },
              },
              { $unwind: { path: '$clinic', preserveNullAndEmptyArrays: true } },
              {
                $project: {
                  _id: 0,
                  clinicId: { $toString: '$_id' },
                  clinicName: { $ifNull: ['$clinic.name', 'Unknown Clinic'] },
                  city: { $ifNull: ['$clinic.city', 'Unknown'] },
                  totalBookings: 1,
                  completedBookings: 1,
                  completionRatePercent: {
                    $cond: [
                      { $gt: [{ $subtract: ['$totalBookings', '$cancelledBookings'] }, 0] },
                      {
                        $round: [
                          {
                            $multiply: [
                              {
                                $divide: [
                                  '$completedBookings',
                                  { $subtract: ['$totalBookings', '$cancelledBookings'] },
                                ],
                              },
                              100,
                            ],
                          },
                          1,
                        ],
                      },
                      0,
                    ],
                  },
                  avgWaitTimeMinutes: {
                    $cond: [
                      { $ne: ['$avgWaitTimeMinutes', null] },
                      { $round: ['$avgWaitTimeMinutes', 1] },
                      null,
                    ],
                  },
                },
              },
              { $sort: { totalBookings: -1 } },
            ],
          },
        },
      ])
      .exec();

    const overall = result?.overall?.[0] ?? {
      totalBookings: 0,
      completedBookings: 0,
      checkedInBookings: 0,
      activeBooked: 0,
      cancelledBookings: 0,
      noShowBookings: 0,
      avgWaitTimeMinutes: null,
    };

    const nonCancelled = overall.totalBookings - overall.cancelledBookings;
    const completionRatePercent =
      nonCancelled > 0 ? Number(((overall.completedBookings / nonCancelled) * 100).toFixed(1)) : 0;

    return {
      sdgTarget: 'SDG 3.8 — Access to essential health services',
      generatedAt: new Date().toISOString(),
      totals: {
        totalBookings: overall.totalBookings,
        completedBookings: overall.completedBookings,
        checkedInBookings: overall.checkedInBookings,
        activeBooked: overall.activeBooked,
        cancelledBookings: overall.cancelledBookings,
        noShowBookings: overall.noShowBookings,
        completionRatePercent,
        avgWaitTimeMinutes:
          overall.avgWaitTimeMinutes !== null && overall.avgWaitTimeMinutes !== undefined
            ? Number(overall.avgWaitTimeMinutes.toFixed(1))
            : null,
      },
      byStatus: result?.byStatus ?? [],
      byClinic: result?.byClinic ?? [],
    };
  }
}
