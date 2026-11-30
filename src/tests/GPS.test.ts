import { expect } from 'chai';
import { disconnectAll, SystemRedisSubscriber } from '../Redis'
import GPS from '../GPS'

// Real publication captured from the "gps" Redis channel (includes gdop and tdop)
const GPS_PUBLICATION = {
	time: "2026-11-30T13:44:09Z", timestamp: 1796046249, fix: 3, qlty: 2,
	hdop: 0.8, pdop: 1.1, vdop: 0.8, satused: 10, dec: 0.0,
	lat: 43.650117, lon: -79.568913, alt: 200.4, speed: 0.8, track: 53.0,
	raw_point: { lat: 43.650125, lon: -79.568878, alt: 201.4, speed: 0.4, track: 172.1 },
	processed: 278149, errors: 103, kphs: 0.00, mphs: 0.00, elevation: "constant",
	gdop: 1.2, tdop: 0.5
}

// Publication from older GPS cores, without gdop and tdop
const { gdop, tdop, ...LEGACY_GPS_PUBLICATION } = GPS_PUBLICATION

// Simulates a message from the "gps" channel and returns the position built by watchPosition
function positionFrom(publication: object): any {
	let position: any
	const watcher = GPS.watchPosition((pos) => { position = pos }, (error) => { throw error })
	SystemRedisSubscriber.emit('message', 'gps', JSON.stringify(publication))
	watcher.unsubscribe()
	return position
}

describe('GPS extras DOP values', () => {
	after(() => disconnectAll())

	it('includes the five DOP values when the publication has them', () => {
		const { extras } = positionFrom(GPS_PUBLICATION)
		expect(extras).to.include({ pdop: 1.1, hdop: 0.8, vdop: 0.8, tdop: 0.5, gdop: 1.2 })
	})

	it('keeps tdop and gdop keys as undefined for legacy publications', () => {
		const { extras } = positionFrom(LEGACY_GPS_PUBLICATION)
		expect(extras).to.include({ pdop: 1.1, hdop: 0.8, vdop: 0.8 })
		// keys must exist so consumers overwrite values from previous publications
		expect(extras).to.have.property('tdop', undefined)
		expect(extras).to.have.property('gdop', undefined)
	})

	it('handles publications missing only one of tdop or gdop', () => {
		const { tdop: _t, ...withoutTdop } = GPS_PUBLICATION
		expect(positionFrom(withoutTdop).extras).to.include({ tdop: undefined, gdop: 1.2 })
		const { gdop: _g, ...withoutGdop } = GPS_PUBLICATION
		expect(positionFrom(withoutGdop).extras).to.include({ tdop: 0.5, gdop: undefined })
	})
})
