import {Linking} from 'react-native';

export const buildCoordinate = (service) => {
    if (!service) {
        return null;
    }

    if (Array.isArray(service) && service.length >= 2) {
        return buildCoordinate({latitude: service[0], longitude: service[1]});
    }

    const latitude = service.latitude ?? service.lat ?? service.service_lat ?? service.serviceLatitude;
    const longitude = service.longitude ?? service.lng ?? service.lon ?? service.lan ?? service.service_lng ?? service.service_lon ?? service.serviceLongitude;
    const coordinates = service.coordinates ?? service.coords;

    if (latitude == null || longitude == null) {
        if (Array.isArray(coordinates) && coordinates.length >= 2) {
            return buildCoordinate({latitude: coordinates[0], longitude: coordinates[1]});
        }

        return null;
    }

    const parsedLatitude = Number(latitude);
    const parsedLongitude = Number(longitude);

    if (!Number.isFinite(parsedLatitude) || !Number.isFinite(parsedLongitude)) {
        return null;
    }

    return {latitude: parsedLatitude, longitude: parsedLongitude};
};

export const openServiceNavigation = async (service) => {
    const coordinate = buildCoordinate(service);

    if (!coordinate) {
        throw new Error('Selected service does not have map coordinates.');
    }

    const destination = `${coordinate.latitude},${coordinate.longitude}`;
    const encodedLabel = encodeURIComponent(service?.name || service?.title || 'Service');
    const mapUrls = [
        `geo:0,0?q=${destination}(${encodedLabel})`,
        `comgooglemaps://?daddr=${destination}&directionsmode=driving`,
        `yandexmaps://maps.yandex.com/?rtext=~${destination}&rtt=auto`,
        `maps://?daddr=${destination}&dirflg=d`,
        `https://www.google.com/maps/dir/?api=1&destination=${destination}`,
    ];

    for (const url of mapUrls) {
        try {
            if (await Linking.canOpenURL(url)) {
                await Linking.openURL(url);
                return;
            }
        } catch (error) {
            console.warn('Failed to open map URL:', error);
        }
    }

    throw new Error('No map application is available on this phone.');
};
