'use client';

import React, { useState } from 'react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  Legend,
  CartesianGrid,
  ReferenceLine,
} from 'recharts';
import { DEFAULT_INSTITUTION_SETTINGS, calculateDailyDeskHours } from '@profping/shared';
import { formatTime } from '../lib/useInstitutionSettings';

/** Averages the days in the past week on which the person actually logged a status. */
function averageOfLastWeek(logs = [], settings) {
  const days = [];
  for (let back = 0; back < 7; back++) {
    const date = new Date();
    date.setDate(date.getDate() - back);
    if (!logs.some((l) => new Date(l.timestamp).toDateString() === date.toDateString())) continue;
    days.push(calculateDailyDeskHours(logs, date, { settings }).stateDurationsHours);
  }
  const mean = (key) => (days.length ? Math.round((days.reduce((sum, d) => sum + d[key], 0) / days.length) * 10) / 10 : 0);
  return { available: mean('available'), in_lecture: mean('in_lecture'), busy: mean('busy') };
}

export default function DeskHourChart({ facultyList = [], title = 'Faculty Desk-Hour Telemetry', settings = DEFAULT_INSTITUTION_SETTINGS }) {
  const target = settings.deskTargetHours;
  const workingHours = `${formatTime(settings.workStart)} – ${formatTime(settings.workEnd)}`;
  const [dateRange, setDateRange] = useState('today'); // 'today' | '7days'

  const chartData = facultyList.map((f) => {
    const hours = dateRange === '7days' ? averageOfLastWeek(f.sampleLogs, settings) : f.stateDurations || {};
    return {
      name: f.name.replace('Prof. ', '').replace('Dr. ', '').split(' ')[0],
      fullName: f.name,
      department: f.department,
      available: hours.available || 0,
      in_lecture: hours.in_lecture || 0,
      busy: hours.busy || 0,
    };
  });

  return (
    <div style={{
      backgroundColor: '#FFFFFF',
      borderRadius: '16px',
      border: '1px solid #C8C5D3',
      boxShadow: '0 4px 20px -2px rgba(25, 13, 74, 0.04)',
      padding: '24px',
      marginBottom: '24px',
    }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px', flexWrap: 'wrap', gap: '12px' }}>
        <div>
          <h3 style={{ fontSize: '18px', fontWeight: 700, color: '#1A191F', margin: 0, letterSpacing: '-0.2px' }}>
            {title}
          </h3>
          <p style={{ fontSize: '13px', color: '#4B4757', margin: '4px 0 0' }}>
            {dateRange === 'today'
              ? `Daily duration breakdown clipped to working hours (${workingHours})`
              : `7-day average daily duration breakdown clipped to working hours (${workingHours})`}
          </p>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '12px', flexWrap: 'wrap' }}>
          {/* Date Selector (Today vs Last 7 Days) */}
          <div style={{
            display: 'flex',
            backgroundColor: '#F4F2FA',
            borderRadius: '9999px',
            padding: '3px',
            border: '1px solid #C8C5D3',
          }}>
            <button
              onClick={() => setDateRange('today')}
              style={{
                backgroundColor: dateRange === 'today' ? '#492FB1' : 'transparent',
                color: dateRange === 'today' ? '#FFFFFF' : '#4B4757',
                border: 'none',
                borderRadius: '9999px',
                padding: '5px 14px',
                fontSize: '12px',
                fontWeight: 700,
                cursor: 'pointer',
                transition: 'all 0.15s ease',
              }}
            >
              Today
            </button>
            <button
              onClick={() => setDateRange('7days')}
              style={{
                backgroundColor: dateRange === '7days' ? '#492FB1' : 'transparent',
                color: dateRange === '7days' ? '#FFFFFF' : '#4B4757',
                border: 'none',
                borderRadius: '9999px',
                padding: '5px 14px',
                fontSize: '12px',
                fontWeight: 700,
                cursor: 'pointer',
                transition: 'all 0.15s ease',
              }}
            >
              Last 7 Days
            </button>
          </div>

          <div style={{
            backgroundColor: '#DCFCE7',
            border: '1px solid rgba(21, 128, 61, 0.3)',
            padding: '6px 14px',
            borderRadius: '9999px',
            fontSize: '12px',
            color: '#14532D',
            fontWeight: 700,
          }}>
            Target: ≥ {target} hrs Availability
          </div>
        </div>
      </div>

      <div style={{ width: '100%', height: 280 }}>
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={chartData} margin={{ top: 10, right: 20, left: -10, bottom: 0 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#E9E7F1" />
            <XAxis dataKey="name" stroke="#4B4757" fontSize={12} tickLine={false} />
            <YAxis stroke="#4B4757" fontSize={12} tickLine={false} unit="h" />
            <ReferenceLine y={target} ifOverflow="extendDomain" stroke="#15803D" strokeDasharray="4 4" label={{ value: `${target}h Target`, fill: '#15803D', fontSize: 11, position: 'insideTopRight' }} />
            <Tooltip
              contentStyle={{
                backgroundColor: '#FFFFFF',
                border: '1px solid #C8C5D3',
                borderRadius: '10px',
                color: '#1A191F',
                fontSize: '12px',
                boxShadow: '0 4px 12px rgba(0, 0, 0, 0.08)',
              }}
              formatter={(value, name) => {
                const label = name === 'available' ? 'Available (Desk)' : name === 'in_lecture' ? 'In Lecture / Lab' : 'Busy / Meeting';
                return [`${value} hrs`, label];
              }}
              labelFormatter={(label, payload) => {
                if (payload && payload[0]) {
                  return `${payload[0].payload.fullName} (${payload[0].payload.department})`;
                }
                return label;
              }}
            />
            <Legend
              wrapperStyle={{ paddingTop: '10px', fontSize: '12px', color: '#1A191F' }}
              formatter={(value) => {
                if (value === 'available') return 'Available (Desk Hours)';
                if (value === 'in_lecture') return 'In Lecture / Lab';
                if (value === 'busy') return 'Busy / Meeting';
                return value;
              }}
            />
            <Bar dataKey="available" name="available" fill="#15803D" radius={[6, 6, 0, 0]} />
            <Bar dataKey="in_lecture" name="in_lecture" fill="#2563EB" radius={[6, 6, 0, 0]} />
            <Bar dataKey="busy" name="busy" fill="#F59E0B" radius={[6, 6, 0, 0]} />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
